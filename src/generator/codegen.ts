import { genImport, genTypeImport, genSafeVariableName } from 'knitwork'
import type { FunctionBinding, LibraryBinding } from './ir.js'

export interface CodegenOptions {
  readonly schemaName?: string
  readonly pathsName?: string
  readonly openName?: string
  readonly importPrefix?: string
  readonly format?: 'typescript' | 'javascript'
}

export function generateLibraryModule(binding: LibraryBinding, options: CodegenOptions = {}): string {
  const name = genSafeVariableName(binding.name)
  const schemaName = options.schemaName ?? `${lowerFirst(name)}Schema`
  const pathsName = options.pathsName ?? `${lowerFirst(name)}LibraryPaths`
  const openName = options.openName ?? `open${upperFirst(name)}`
  const importPrefix = options.importPrefix ?? '.'
  const functions = binding.declarations.filter((item): item is FunctionBinding => item.kind === 'function')
  const platformOption = formatPlatformOption(binding.platform)

  const js = options.format === 'javascript'
  const style = { singleQuotes: true }
  const imports = js
    ? [
        genImport(importPrefix, ['dlopen', 't'], style),
        genImport(`${importPrefix}/paths`, ['resolveBindingLibraryPathSync'], style),
      ]
    : [
        genTypeImport(`${importPrefix}/define.js`, ['InferLibrary', 'SymbolsSchema'], style),
        genImport(`${importPrefix}/runtime.js`, ['dlopen'], style),
        genImport(`${importPrefix}/paths.js`, ['resolveBindingLibraryPathSync'], style),
        genImport(`${importPrefix}/types.js`, ['t'], style),
      ]

  return [
    ...imports,
    '',
    `export const ${pathsName} = {`,
    `  env: ${JSON.stringify(binding.env ?? `UNFFI_${binding.name.toUpperCase()}_PATH`)},`,
    `  candidates: ${formatStringArray(binding.libraryNames)},`,
    js ? '}' : '} as const',
    '',
    `export const ${schemaName} = {`,
    ...functions.map((fn) => schemaProperty(fn)),
    js ? '}' : '} as const satisfies SymbolsSchema',
    '',
    js
      ? `export async function ${openName}(pathOverride) {`
      : `export async function ${openName}(pathOverride?: string): Promise<InferLibrary<typeof ${schemaName}>> {`,
    `  const path = resolveBindingLibraryPathSync(${pathsName}, { ${platformOption}pathOverride })`,
    `  return dlopen(path, ${schemaName})`,
    `}`,
    '',
  ].join('\n')
}

function formatPlatformOption(platform: LibraryBinding['platform']): string {
  const libraryPlatform = toLibraryPlatform(platform)
  return libraryPlatform === undefined ? '' : `platform: ${JSON.stringify(libraryPlatform)}, `
}

function toLibraryPlatform(platform: LibraryBinding['platform']): 'linux' | 'darwin' | 'win32' | undefined {
  if (platform === 'macos') return 'darwin'
  if (platform === 'windows') return 'win32'
  if (platform === 'linux') return 'linux'
  return undefined
}

function formatStringArray(values: readonly string[]): string {
  return `[${values.map((value) => JSON.stringify(value)).join(', ')}]`
}

function quoteKey(key: string): string {
  return /^[A-Za-z_$][\w$]*$/.test(key) ? key : JSON.stringify(key)
}

function lowerFirst(value: string): string {
  return value.length === 0 ? value : `${value[0]!.toLowerCase()}${value.slice(1)}`
}

function upperFirst(value: string): string {
  return value.length === 0 ? value : `${value[0]!.toUpperCase()}${value.slice(1)}`
}

export function schemaProperty(
  fn: FunctionBinding,
  args = fn.args.map((arg) => arg.type.tExpression),
): string {
  const key = fn.name === '__proto__' ? "['__proto__']" : quoteKey(fn.name)
  return `  ${key}: { args: [${args.join(', ')}], returns: ${fn.returns.tExpression} },`
}
