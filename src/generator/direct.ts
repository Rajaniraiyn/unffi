import { readFileSync } from 'node:fs'
import { genImport, genString } from 'knitwork'
export { inlineSource } from './output.js'
import { emitSchema } from './output.js'
import { mapCType, normalizeCType } from './types.js'
import type { AbiType, BindingPlatform, HeaderSource } from './ir.js'
import { parseHeaderWithClang } from './parser.js'

export interface SourceOptions extends Partial<Pick<HeaderSource, 'language' | 'defines' | 'includeDirs'>> {
  readonly platform?: BindingPlatform
  readonly clangPath?: string
  /** Type an opener with a bundled default library. Type checking parses declarations without building a library. */
  readonly compile?: boolean
}

export const nativeSource = /\.(?:c|h|cc|cpp|cxx|hh|hpp|hxx)$/
export function sourceLanguage(path: string): HeaderSource['language'] {
  return /\.(?:cc|cpp|cxx|hh|hpp|hxx)$/.test(path) ? 'c++' : 'c'
}

const views: Partial<Record<AbiType['kind'], string>> = {
  i8: 'Int8Array',
  u8: 'Uint8Array',
  i16: 'Int16Array',
  u16: 'Uint16Array',
  i32: 'Int32Array',
  u32: 'Uint32Array',
  i64: 'BigInt64Array',
  u64: 'BigUint64Array',
  f32: 'Float32Array',
  f64: 'Float64Array',
}

// Only infer views for a single level of indirection to a numeric scalar.
// A returned pointer has no known length or ownership and stays a pointer.
function argument(type: AbiType, typed: boolean, platform: BindingPlatform = 'portable') {
  if (type.pointerDepth !== 1) return type.tExpression
  const base = normalizeCType(type.source).replace(/\*$/, '').trim()
  if (type.kind === 'cstring') return /\bconst\b/.test(base) ? 't.cstring' : 't.bytes'
  if (/\b(struct|union|enum)\b/.test(base)) return type.tExpression
  const view = views[mapCType(base, { platform }).kind]
  if (!view) return type.tExpression
  if (view === 'Uint8Array') return 't.bytes'
  return typed ? `t.view<${view}>()` : 't.buffer'
}

/** One schema emitter for both editor snapshots and executable modules. Spans use UTF-16. */
export function transformSource(
  fileName: string,
  content: string,
  options: SourceOptions = {},
  format: 'typescript' | 'javascript' | 'editor' = 'typescript',
  asset?: { path: string; embedded: boolean },
) {
  const { platform, clangPath, compile, language = sourceLanguage(fileName), ...header } = options
  const parsed = parseHeaderWithClang(
    { ...header, path: fileName, language },
    {
      content,
      recover: format === 'editor',
      ...(platform && { platform }),
      ...(clangPath && { clangPath }),
    },
  )
  const error = parsed.diagnostics.find((d) => d.level === 'error')
  if (error && format !== 'editor')
    throw new Error(
      format === 'javascript' ? error.message.replaceAll('<stdin>', () => fileName) : error.message,
    )
  const typed = format !== 'javascript'
  const bundled = asset !== undefined || (typed && compile)
  const factory = bundled ? 'createAssetOpener' : 'createOpener'
  const module = emitSchema({
    file: fileName,
    content,
    declarations: parsed.declarations,
    imports: [
      genImport('unffi', ['dlopen']),
      genImport('unffi/types', ['t', 'defineSchema']),
      genImport('unffi/binding', [factory]),
      ...(asset?.embedded ? [genImport(asset.path, 'binary', { attributes: { type: 'file' } })] : []),
    ],
    schemaName: 'schema',
    argument: (type) => argument(type, typed, platform),
    opener: (origin) => {
      const args = ['schema', 'dlopen', origin]
      if (bundled) args.push(asset?.embedded ? 'binary' : genString(asset?.path ?? ''), 'import.meta.url')
      return `export const open = ${factory}(${args.join(', ')})`
    },
  })
  return Object.assign(module, { diagnostics: parsed.diagnostics })
}

/** Read a local source for bundler and runtime loaders. Never opens a native library. */
export function loadSource(
  path: string,
  options: SourceOptions = {},
  asset?: { path: string; embedded: boolean },
) {
  return transformSource(path, readFileSync(path, 'utf8'), options, 'javascript', asset)
}
