import type { FunctionBinding, LibraryBinding } from './ir.js'

export interface CodegenOptions {
  readonly schemaName?: string
  readonly pathsName?: string
  readonly openName?: string
  readonly importPrefix?: string
  readonly format?: 'typescript' | 'javascript'
}

export function generateLibraryModule(binding: LibraryBinding, options: CodegenOptions = {}): string {
  const schemaName = options.schemaName ?? `${lowerFirst(binding.name)}Schema`
  const pathsName = options.pathsName ?? `${lowerFirst(binding.name)}LibraryPaths`
  const openName = options.openName ?? `open${upperFirst(binding.name)}`
  const importPrefix = options.importPrefix ?? '.'
  const functions = binding.declarations.filter((item): item is FunctionBinding => item.kind === 'function')
  const platformOption = formatPlatformOption(binding.platform)

  const js = options.format === 'javascript'
  const imports = js
    ? [
        `import { dlopen, t } from '${importPrefix}'`,
        `import { resolveBindingLibraryPathSync } from '${importPrefix}/paths'`,
      ]
    : [
        `import type { InferLibrary, SymbolsSchema } from '${importPrefix}/define.js'`,
        `import { dlopen } from '${importPrefix}/runtime.js'`,
        `import { resolveBindingLibraryPathSync } from '${importPrefix}/paths.js'`,
        `import { t } from '${importPrefix}/types.js'`,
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
    ...functions.map(
      (fn) =>
        `  ${quoteKey(fn.name)}: { args: [${fn.args.map((arg) => arg.type.tExpression).join(', ')}], returns: ${fn.returns.tExpression} },`,
    ),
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
