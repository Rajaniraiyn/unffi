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
  /** Retain complete declarations while the editor reports syntax errors. */
  readonly recover?: boolean
  readonly clangPath?: string
  readonly platform?: BindingPlatform
}

interface Location {
  readonly file?: string
  readonly line?: number
  readonly offset?: number
  readonly tokLen?: number
  readonly includedFrom?: unknown
  readonly isMacroArgExpansion?: boolean
}

interface ClangNode {
  readonly isInvalid?: boolean
  readonly storageClass?: string
  readonly mangledName?: string
  readonly isImplicit?: boolean
  readonly kind?: string
  readonly name?: string
  readonly loc?: Location & {
    readonly spellingLoc?: Location
    readonly expansionLoc?: Location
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
  let failure: BindingDiagnostic | undefined
  if (result.status !== 0) {
    const stderr = result.stderr?.trim()
    const message = zigSnapshot
      ? stderr?.replace(/^.*[\\/][a-f0-9]+-stdin\.c(?:pp)?(?=:\d+:\d+:)/gm, '<stdin>')
      : stderr
    failure = {
      level: 'error',
      message: result.error?.message || message || `${command} exited with status ${result.status}`,
      source: source.path,
    }
    if (!options.recover || result.status !== 1 || !result.stdout)
      return { source, declarations: [], diagnostics: [failure] }
  }

  try {
    const ast = JSON.parse(result.stdout) as ClangNode
    const parsed = parseClangAst(source, ast, options.platform, zigSnapshot)
    return failure ? { ...parsed, diagnostics: [failure, ...parsed.diagnostics] } : parsed
  } catch (error) {
    return {
      source,
      declarations: [],
      diagnostics: [
        failure ?? {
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

  let aliases = new Map<string, AbiType>()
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

  function visit(node: ClangNode) {
    if (node.isInvalid) return
    if (
      node.kind === 'TranslationUnitDecl' ||
      node.kind === 'LinkageSpecDecl' ||
      node.kind === 'ExportDecl'
    ) {
      node.inner?.forEach(visit)
      return
    }
    // Function bodies and class members cannot add exports to this scope.
    // A namespace can contain C exports, but its aliases must stay local.
    if (node.kind === 'NamespaceDecl') {
      const outer = aliases
      aliases = new Map(outer)
      node.inner?.forEach(visit)
      aliases = outer
      return
    }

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

      // An argument may spell the exported name literally. Token pasting
      // instead synthesizes an identifier with no editable spelling.
      const expansion = node.loc?.expansionLoc
      const spelling = node.loc?.spellingLoc
      const literal =
        expansion?.isMacroArgExpansion && spelling?.file !== '<scratch space>' && !spelling?.includedFrom
      const location = literal ? spelling : (expansion ?? node.loc)
      seen.add(node.name)
      declarations.push({
        kind: 'function',
        ...(location?.offset !== undefined && { byteOffset: location.offset }),
        ...(expansion?.tokLen && !literal ? { macroLength: expansion.tokLen } : {}),
        name: node.name,
        symbol: node.name,
        returns,
        args,
        source: source.path,
      })
      return
    }

    if ((node.kind === 'TypedefDecl' || node.kind === 'TypeAliasDecl') && node.name && node.type?.qualType) {
      const type = resolveType(node.type.qualType)
      aliases.set(node.name, type)
      declarations.push({
        kind: 'typeAlias',
        name: node.name,
        type,
        source: source.path,
      })
    }
  }

  visit(ast)
  return { source, declarations, diagnostics }
}

function isFromSource(node: ClangNode, sourcePath: string, zigSnapshot: boolean): boolean {
  const loc = node.loc?.expansionLoc ?? node.loc
  if (node.isImplicit || !loc || loc.includedFrom) return false
  if (!loc.file) return loc.line !== undefined || loc.offset !== undefined
  if (zigSnapshot && /[\\/][a-f0-9]+-stdin\.c(?:pp)?$/.test(loc.file)) return true
  return loc.file === '<stdin>' || resolve(loc.file) === sourcePath
}

function parseFunctionType(type: string): { returns: string; args: readonly string[] } | null {
  const match = /^(?<returns>.+?)\s*\((?<args>.*)\)(?: noexcept)?$/.exec(type)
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
