import { genImport } from 'knitwork'
import { schemaProperty } from './codegen.js'
import type { BindingPlatform, HeaderSource } from './ir.js'
import { parseHeaderWithClang } from './parser.js'

export interface SourceOptions extends Partial<Pick<HeaderSource, 'language' | 'defines' | 'includeDirs'>> {
  readonly platform?: BindingPlatform
  readonly clangPath?: string
}

export const nativeSource = /\.(?:c|h|cc|cpp|cxx|hh|hpp|hxx)$/
export function sourceLanguage(path: string): HeaderSource['language'] {
  return /\.(?:cc|cpp|cxx|hh|hpp|hxx)$/.test(path) ? 'c++' : 'c'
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
    const row = schemaProperty(fn)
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
  text += `export async function open(path${typed ? ': string' : ''}) { return dlopen(path, schema) }\n`
  return { text, mappings, diagnostics: parsed.diagnostics }
}
