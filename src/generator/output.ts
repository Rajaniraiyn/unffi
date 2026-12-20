import { addSegment, GenMapping, setSourceContent, toEncodedMap } from '@jridgewell/gen-mapping'
import { genObjectFromRaw, genObjectFromValues, genObjectKey, wrapInDelimiters } from 'knitwork'
import { basename } from 'node:path'
import type { AbiType, BindingDeclaration } from './ir.js'

type Mapping = [
  virtualStart: number,
  virtualLength: number,
  originalStart: number,
  originalLength: number,
  kind: 0 | 1,
]

interface ModuleOptions {
  file: string
  content: string
  declarations: readonly BindingDeclaration[]
  imports: string[]
  schemaName: string
  argument?: (type: AbiType) => string
  opener: (origin: string) => string
}

// Clang reports byte offsets. Source maps and TS identifiers use UTF-16.
// Visit the ordered declarations once, without rescanning the source prefix.
function locate(content: string) {
  const bytes = Buffer.from(content)
  let byte = 0,
    offset = 0,
    line = 0,
    lineStart = 0,
    next = content.indexOf('\n')
  return (at: number | undefined, name: string, macroLength?: number) => {
    if (at === undefined || at < byte || at >= bytes.length) return
    offset += bytes.toString('utf8', byte, at).length
    byte = at
    if (!macroLength && !content.startsWith(name, offset)) return
    const length = macroLength ? bytes.toString('utf8', at, at + macroLength).length : name.length
    while (next >= 0 && next < offset) {
      line++
      lineStart = next + 1
      next = content.indexOf('\n', lineStart)
    }
    return { offset, length, line, column: offset - lineStart }
  }
}

export function emitSchema({
  file,
  content,
  declarations,
  imports,
  schemaName,
  argument = (type) => type.tExpression,
  opener,
}: ModuleOptions) {
  const position = locate(content)
  const rows: string[] = []
  const positions: string[] = []
  const mappings: Mapping[] = []
  const segments: {
    line: number
    column: number
    name: string
    originalLine: number
    originalColumn: number
    lines: number
  }[] = []
  const prefix = [...imports, `export const ${schemaName} = defineSchema(`].join('\n')
  // Knitwork opens a non-empty object with "{\n" and joins properties with ",\n".
  let start = prefix.length + 2
  let line = prefix.split('\n').length
  for (const fn of declarations) {
    if (fn.kind !== 'function') continue
    const key = fn.name === '__proto__' ? "['__proto__']" : genObjectKey(fn.name)
    const value = genObjectFromRaw(
      { args: fn.args.map((arg) => argument(arg.type)), returns: fn.returns.tExpression },
      '  ',
    )
    const row = `  ${key}: ${value}`
    const lines = row.split('\n').length
    const source = position(fn.byteOffset, fn.name, fn.macroLength)
    if (source) {
      const column = row.indexOf(fn.name)
      mappings.push([start + column, fn.name.length, source.offset, source.length, fn.macroLength ? 1 : 0])
      segments.push({
        line,
        column,
        name: fn.name,
        originalLine: source.line,
        originalColumn: source.column,
        lines,
      })
    }
    positions.push(source ? `${source.line + 1}:${source.column + 1}` : '')
    rows.push(row)
    start += row.length + 2
    line += lines
  }
  const origin = genObjectFromValues({ file: basename(file), positions: positions.join(',') })
  const text = prefix + wrapInDelimiters(rows) + ')\n' + opener(origin) + '\n'
  return {
    text,
    mappings,
    get map() {
      const map = new GenMapping()
      setSourceContent(map, file, content)
      for (const s of segments) {
        for (let i = 0; i < s.lines; i++)
          addSegment(map, s.line + i, i === 0 ? s.column : 0, file, s.originalLine, s.originalColumn, s.name)
      }
      return toEncodedMap(map)
    },
  }
}

export function inlineSource(output: { text: string; map: unknown }) {
  const encoded = Buffer.from(JSON.stringify(output.map)).toString('base64')
  return output.text + '\n//# sourceMappingURL=data:application/json;base64,' + encoded
}
