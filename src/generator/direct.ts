import { readFileSync } from 'node:fs'
import { genImport } from 'knitwork'
import { schemaProperty } from './codegen.js'
import { mapCType, normalizeCType } from './types.js'
import type { AbiType, BindingPlatform, HeaderSource } from './ir.js'
import { parseHeaderWithClang } from './parser.js'

export interface SourceOptions extends Partial<Pick<HeaderSource, 'language' | 'defines' | 'includeDirs'>> {
  readonly platform?: BindingPlatform
  readonly clangPath?: string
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

type Mapping = [
  virtualStart: number,
  virtualLength: number,
  originalStart: number,
  originalLength: number,
  kind: 0,
]

/** One schema emitter for both editor snapshots and executable modules. Spans use UTF-16. */
export function transformSource(
  fileName: string,
  content: string,
  options: SourceOptions = {},
  format: 'typescript' | 'javascript' = 'typescript',
) {
  const { platform, clangPath, language = sourceLanguage(fileName), ...header } = options
  const parsed = parseHeaderWithClang(
    { ...header, path: fileName, language },
    {
      content,
      ...(platform && { platform }),
      ...(clangPath && { clangPath }),
    },
  )
  const error = parsed.diagnostics.find((d) => d.level === 'error')
  if (error) throw new Error(error.message)
  const typed = format === 'typescript'
  let text =
    genImport('unffi', ['dlopen']) +
    '\n' +
    genImport('unffi/types', ['t', 'defineSchema']) +
    '\nexport const schema = defineSchema({\n'
  const mappings: Mapping[] = []
  const bytes = typed ? Buffer.from(content) : undefined
  let byte = 0,
    offset = 0
  for (const fn of parsed.declarations) {
    if (fn.kind !== 'function') continue
    const row = schemaProperty(
      fn,
      fn.args.map((arg) => argument(arg.type, typed, platform)),
    )
    if (bytes && fn.byteOffset !== undefined && fn.byteOffset >= byte) {
      offset += bytes.toString('utf8', byte, fn.byteOffset).length
      byte = fn.byteOffset
      if (content.startsWith(fn.name, offset)) {
        mappings.push([text.length + row.indexOf(fn.name), fn.name.length, offset, fn.name.length, 0])
      }
    }
    text += row + '\n'
  }
  text += '})\n'
  text += `export function open(path${typed ? ': string' : ''}) { return dlopen(path, schema) }\n`
  return { text, mappings, diagnostics: parsed.diagnostics }
}

/** Read a local source for bundler and runtime loaders. Never opens a native library. */
export function loadSource(path: string, options: SourceOptions = {}) {
  return transformSource(path, readFileSync(path, 'utf8'), options, 'javascript')
}
