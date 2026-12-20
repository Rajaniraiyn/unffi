import { genImport, genSafeVariableName, genObjectFromValues, genString } from 'knitwork'
import { emitSchema } from './output.js'
import type { LibraryBinding } from './ir.js'

export interface CodegenOptions {
  readonly schemaName?: string
  readonly pathsName?: string
  readonly openName?: string
  readonly importPrefix?: string
  readonly format?: 'typescript' | 'javascript'
}

export function generateLibraryModule(binding: LibraryBinding, options: CodegenOptions = {}): string {
  return emitLibrary(binding, options).text
}

export function emitLibrary(binding: LibraryBinding, options: CodegenOptions = {}, content = '') {
  const name = genSafeVariableName(binding.name)
  const schemaName = options.schemaName ?? `${lowerFirst(name)}Schema`
  const pathsName = options.pathsName ?? `${lowerFirst(name)}LibraryPaths`
  const openName = options.openName ?? `open${upperFirst(name)}`
  const importPrefix = options.importPrefix ?? '.'
  const platform = toLibraryPlatform(binding.platform)
  const metadata = genObjectFromValues({
    env: binding.env ?? `UNFFI_${binding.name.toUpperCase()}_PATH`,
    candidates: binding.libraryNames,
  })
  const js = options.format === 'javascript'
  const style = { singleQuotes: true }
  const imports = [
    genImport(js ? importPrefix : `${importPrefix}/runtime.js`, ['dlopen'], style),
    genImport(`${importPrefix}/types${js ? '' : '.js'}`, ['t', 'defineSchema'], style),
    genImport(`${importPrefix}/binding${js ? '' : '.js'}`, ['createLibraryOpener'], style),
    `export const ${pathsName} = ${metadata}${js ? '' : ' as const'}`,
  ]
  return emitSchema({
    file: binding.header.path,
    content,
    declarations: binding.declarations,
    imports,
    schemaName,
    opener: (origin) => {
      const args = [schemaName, 'dlopen', origin, pathsName]
      if (platform) args.push(genString(platform))
      return `export const ${openName} = createLibraryOpener(${args.join(', ')})`
    },
  })
}

function toLibraryPlatform(platform: LibraryBinding['platform']): 'linux' | 'darwin' | 'win32' | undefined {
  if (platform === 'macos') return 'darwin'
  if (platform === 'windows') return 'win32'
  if (platform === 'linux') return 'linux'
  return undefined
}

function lowerFirst(value: string): string {
  return value.length === 0 ? value : `${value[0]!.toLowerCase()}${value.slice(1)}`
}

function upperFirst(value: string): string {
  return value.length === 0 ? value : `${value[0]!.toUpperCase()}${value.slice(1)}`
}
