import { expect, test } from 'bun:test'
import { transformSource } from '../../src/generator/direct.js'

test('UTF-16 source spans point at the original declaration after non-ASCII text', () => {
  const content = '/* 🐝 */ int add(int a, int b);\r\n/* π */ double twice(double n);'
  const { text, mappings } = transformSource('math.h', content)
  expect(mappings).toHaveLength(2)
  for (const [start, len, pos, size, kind] of mappings) {
    expect(kind).toBe(0)
    expect(text.slice(start, start + len)).toBe(content.slice(pos, pos + size))
  }
  expect(mappings.map(([, , pos, size]) => content.slice(pos, pos + size))).toEqual(['add', 'twice'])
  const js = transformSource('math.h', content, {}, 'javascript')
  expect(js.text).toBe(text.replace('path: string', 'path'))
  expect(js.mappings).toEqual([])
})

test('infers writable and numeric views without turning opaque handles into arrays', () => {
  const header = `
 void change(char *dst, const char *src, double *values, void *handle, int **out);
 int *lookup(int index);`
  const { text } = transformSource('types.h', header)
  expect(text).toContain('args: [t.bytes, t.cstring, t.view<Float64Array>(), t.pointer, t.pointer]')
  expect(text).toContain('lookup: { args: [t.i32], returns: t.pointer }')
  expect(text).toContain('export function open(path: string) { return dlopen(path, schema) }')
})
