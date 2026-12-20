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
  expect(js.text).toBe(text)
  expect(js.mappings).toEqual(mappings)
})

test('infers writable and numeric views without turning opaque handles into arrays', () => {
  const header = `
 void change(char *dst, const char *src, double *values, void *handle, int **out);
 int *lookup(int index);`
  const { text } = transformSource('types.h', header)
  expect(text.replace(/\s+/g, '')).toContain(
    'args:[t.bytes,t.cstring,t.view<Float64Array>(),t.pointer,t.pointer]',
  )
  expect(text.replace(/\s+/g, '')).toContain('lookup:{args:[t.i32],returns:t.pointer}')
  expect(text).toContain('const symbols = moduleSymbols(await openModule(schema, dlopen,')
})

test('expanded identifiers use whole-token spans, while macro arguments retain exact spans', () => {
  const content = `/* λ */
#define EXPORT(name) int api_##name(int);
#define DECLARE(name) int name(void);
EXPORT(add)
DECLARE(version)`
  const output = transformSource('api.h', content)
  const spans = output.mappings.map(([start, length, pos, size, kind]) => [
    output.text.slice(start, start + length),
    content.slice(pos, pos + size),
    kind,
  ])
  expect(spans).toEqual([
    ['api_add', 'EXPORT', 1],
    ['version', 'version', 0],
  ])
  expect(output.text).toContain('4:1,5:9')
  expect(output.map.names).toEqual(['api_add', 'version'])
})

test('a C++ using alias follows active defines and C linkage', () => {
  const content = `#ifdef WIDE
using Key = unsigned long long;
#else
using Key = unsigned int;
#endif
extern "C" Key lookup(Key id) noexcept;
int not_exported(Key id);`
  for (const [wide, type] of [
    [false, 'u32'],
    [true, 'u64'],
  ] as const) {
    const result = transformSource('key.hpp', content, { defines: wide ? { WIDE: true } : {} })
    expect(result.diagnostics).toEqual([])
    expect(result.text.replace(/\s+/g, '')).toContain(`lookup:{args:[t.${type}],returns:t.${type}}`)
    expect(result.text).not.toContain('not_exported')
  }
})

test('only editor snapshots recover valid declarations from an unfinished C++ file', () => {
  const content = 'extern "C" int ready(int value);\nextern "C" int editing('
  const result = transformSource('edit.hpp', content, {}, 'editor')
  expect(result.diagnostics[0]?.level).toBe('error')
  expect(result.text).toContain('ready:')
  expect(result.text).not.toContain('editing:')
  expect(result.mappings).toHaveLength(1)
  for (const format of ['typescript', 'javascript'] as const) {
    expect(() => transformSource('edit.hpp', content, {}, format)).toThrow()
  }
})

test('nested aliases cannot change another function signature', () => {
  const content = `using Key = unsigned int;
namespace other { using Key = double; extern "C" Key local(Key); }
struct Private { using Key = short; };
void hidden() { using Key = float; }
extern "C" Key lookup(Key);`
  const { text } = transformSource('scope.hpp', content)
  expect(text.replace(/\s+/g, '')).toContain('local:{args:[t.f64],returns:t.f64}')
  expect(text.replace(/\s+/g, '')).toContain('lookup:{args:[t.u32],returns:t.u32}')
})
