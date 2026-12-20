import { runCompiler } from './toolchain.js'
import { dirname, resolve } from 'node:path'
import type {
  AbiParameter,
  AbiType,
  BindingPlatform,
  BindingDeclaration,
  BindingDiagnostic,
  HeaderSource,
  ParsedHeader,
} from './ir.js'
import { isSupportedCType, mapCType } from './types.js'

export interface ParseHeaderOptions {
  /** Editor snapshot, including unsaved changes. Clang reads it from stdin. */
  readonly content?: string
  readonly clangPath?: string
  readonly platform?: BindingPlatform
}

interface ClangNode {
  readonly storageClass?: string
  readonly mangledName?: string
  readonly isImplicit?: boolean
  readonly kind?: string
  readonly name?: string
  readonly loc?: {
    readonly file?: string
    readonly line?: number
    readonly offset?: number
    readonly includedFrom?: unknown
  }
  readonly type?: { readonly qualType?: string }
  readonly inner?: readonly ClangNode[]
}

export function parseHeaderWithClang(source: HeaderSource, options: ParseHeaderOptions = {}): ParsedHeader {
  const args = [
    '-x',
    source.language === 'c++' ? 'c++' : 'c',
    '-Xclang',
    '-ast-dump=json',
    ...formatDefines(source.defines),
    ...(source.includeDirs ?? []).flatMap((dir) => ['-I', dir]),
    ...(options.content === undefined
      ? [resolve(source.path)]
      : ['-iquote', dirname(resolve(source.path)), '-']),
  ]

  const { command, result, viaZig } = runCompiler(
    { clangPath: options.clangPath, cpp: source.language === 'c++', ast: true },
    args,
    {
      input: options.content,
      encoding: 'utf8',
      maxBuffer: 32 * 1024 * 1024,
    },
  )
  // Zig materializes stdin in its cache. Keep editor diagnostics relative to the snapshot.
  const zigSnapshot = viaZig && options.content !== undefined
  if (result.status !== 0) {
    const stderr = result.stderr?.trim()
    const message = zigSnapshot
      ? stderr?.replace(/^.*[\\/][a-f0-9]+-stdin\.c(?:pp)?(?=:\d+:\d+:)/gm, '<stdin>')
      : stderr
    return {
      source,
      declarations: [],
      diagnostics: [
        {
          level: 'error',
          message: result.error?.message || message || `${command} exited with status ${result.status}`,
          source: source.path,
        },
      ],
    }
  }

  try {
    const ast = JSON.parse(result.stdout) as ClangNode
    return parseClangAst(source, ast, options.platform, zigSnapshot)
  } catch (error) {
    return {
      source,
      declarations: [],
      diagnostics: [
        {
          level: 'error',
          message: `Failed to parse clang JSON AST: ${error instanceof Error ? error.message : String(error)}`,
          source: source.path,
        },
      ],
    }
  }
}

export function parseClangAst(
  source: HeaderSource,
  ast: ClangNode,
  platform: BindingPlatform = 'portable',
  zigSnapshot = false,
): ParsedHeader {
  const declarations: BindingDeclaration[] = []
  const diagnostics: BindingDiagnostic[] = []
  const sourcePath = resolve(source.path)
  const seen = new Set<string>()

  const aliases = new Map<string, AbiType>()
  function resolveType(source: string): AbiType {
    const known = mapCType(source, { platform })
    if (known.kind !== 'opaque') return known
    const alias = aliases.get(source)
    if (alias) return { ...alias, source }

    // Only simple scalar callbacks can be passed unchanged on every backend.
    const match = /^([^()]+?)\s*\(\s*\*\s*\)\s*\(([^()]*)\)$/.exec(source)
    if (!match) return known
    const result = resolveType(match[1]!.trim())
    const params = match[2]!.trim()
    const args = params === 'void' ? [] : params.split(',').map((arg) => resolveType(arg.trim()))
    const scalar = (type: AbiType) => /^(?:[iu](?:8|16|32)|f(?:32|64))$/.test(type.kind)
    if (!(scalar(result) || result.kind === 'void') || !args.every(scalar)) return known
    return {
      source,
      kind: 'function',
      tsType: `(${args.map((arg, i) => `arg${i}: ${arg.tsType}`).join(', ')}) => ${result.tsType}`,
      tExpression: `t.fn([${args.map((arg) => arg.tExpression).join(', ')}], ${result.tExpression})`,
    }
  }

  walk(ast, (node) => {
    if (!isFromSource(node, sourcePath, zigSnapshot)) return

    if (node.kind === 'FunctionDecl' && node.name && node.type?.qualType) {
      // A source can contain both a prototype and a definition. Local helpers
      // and C++ symbols without C linkage cannot be opened by this name.
      if (node.storageClass === 'static' || seen.has(node.name)) return
      if (node.mangledName && node.mangledName !== node.name && node.mangledName !== '_' + node.name) return
      const parsed = parseFunctionType(node.type.qualType)
      if (!parsed) {
        diagnostics.push({
          level: 'warning',
          message: `Unsupported function type: ${node.type.qualType}`,
          symbol: node.name,
        })
        return
      }

      const returns = resolveType(parsed.returns)
      const args = parsed.args.map((arg, index): AbiParameter => ({
        name: `arg${index}`,
        type: resolveType(arg),
      }))
      const unsupported = !isSupportedCType(returns)
        ? returns
        : args.find(({ type }) => type.kind !== 'function' && !isSupportedCType(type))?.type
      if (unsupported) {
        diagnostics.push({
          level: 'warning',
          message: `Skipped ${node.name}: unsupported type ${unsupported.source}`,
          symbol: node.name,
        })
        return
      }

      seen.add(node.name)
      declarations.push({
        kind: 'function',
        ...(node.loc?.offset !== undefined && { byteOffset: node.loc.offset }),
        name: node.name,
        symbol: node.name,
        returns,
        args,
        source: source.path,
      })
      return
    }

    if (node.kind === 'TypedefDecl' && node.name && node.type?.qualType) {
      const type = resolveType(node.type.qualType)
      aliases.set(node.name, type)
      declarations.push({
        kind: 'typeAlias',
        name: node.name,
        type,
        source: source.path,
      })
    }
  })

  return { source, declarations, diagnostics }
}

function walk(node: ClangNode, visit: (node: ClangNode) => void) {
  visit(node)
  for (const child of node.inner ?? []) walk(child, visit)
}

function isFromSource(node: ClangNode, sourcePath: string, zigSnapshot: boolean): boolean {
  if (node.isImplicit || node.loc?.includedFrom) return false
  if (node.loc && !node.loc.file) return node.loc.line !== undefined || node.loc.offset !== undefined
  if (!node.loc?.file) return false
  if (zigSnapshot && /[\\/][a-f0-9]+-stdin\.c(?:pp)?$/.test(node.loc.file)) return true
  return node.loc.file === '<stdin>' || resolve(node.loc.file) === sourcePath
}

function parseFunctionType(type: string): { returns: string; args: readonly string[] } | null {
  const match = /^(?<returns>.+?)\s*\((?<args>.*)\)$/.exec(type)
  if (!match?.groups) return null
  const returns = match.groups.returns
  const rawArgs = match.groups.args
  if (returns === undefined || rawArgs === undefined) return null
  const args = rawArgs.trim()
  return {
    returns: returns.trim(),
    args: args === '' || args === 'void' ? [] : splitArgs(args),
  }
}

function splitArgs(args: string): string[] {
  const result: string[] = []
  let current = ''
  let depth = 0
  for (const char of args) {
    if (char === '(') depth++
    if (char === ')') depth--
    if (char === ',' && depth === 0) {
      result.push(current.trim())
      current = ''
      continue
    }
    current += char
  }
  if (current.trim()) result.push(current.trim())
  return result
}

export function formatDefines(defines: HeaderSource['defines']): string[] {
  if (!defines) return []
  return Object.entries(defines).map(([key, value]) => {
    if (value === true) return `-D${key}`
    return `-D${key}=${value}`
  })
}
