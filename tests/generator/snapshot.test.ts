import { expect, test } from 'bun:test'
import { resolve } from 'node:path'
import { parseHeaderWithClang } from '../../src/generator/parser.js'

test('parses editor snapshots, local includes and exported definitions', () => {
  const content = `// π
#include "basic.h"
static int helper(void) { return 1; }
int add(int a, int b);
int add(int a, int b) { return a+b; }`
  const parsed = parseHeaderWithClang(
    { path: resolve('tests/fixtures/headers/unsaved.c'), language: 'c' },
    { content },
  )
  expect(parsed.diagnostics).toEqual([])
  const functions = parsed.declarations.filter((d) => d.kind === 'function')
  expect(functions.map((d) => d.name)).toEqual(['add'])
  expect(functions[0]?.byteOffset).toBe(Buffer.byteLength(content.slice(0, content.indexOf('add'))))
})

test('only exposes C linkage in C++ snapshots', () => {
  const parsed = parseHeaderWithClang(
    { path: 'math.cpp', language: 'c++' },
    { content: 'int privateFn(); extern "C" int publicFn();' },
  )
  expect(parsed.declarations.map((d) => d.name)).toEqual(['publicFn'])
})

test('resolves standard headers and keeps byte offsets after preprocessing', () => {
  const content = `#include <stdint.h>
#ifdef EXPOSE
/* π */ uint32_t mask(uint32_t flags);
#endif`
  const parsed = parseHeaderWithClang(
    { path: 'flags.h', language: 'c', defines: { EXPOSE: true } },
    { content },
  )
  expect(parsed.diagnostics).toEqual([])
  expect(parsed.declarations.map((item) => item.name)).toEqual(['mask'])
  expect(parsed.declarations.find((item) => item.kind === 'function')?.byteOffset).toBe(
    Buffer.byteLength(content.slice(0, content.indexOf('mask'))),
  )
})

test('an explicit compiler path cannot silently fall back to another compiler', () => {
  const parsed = parseHeaderWithClang(
    { path: 'math.h', language: 'c' },
    { content: 'int add(int, int);', clangPath: resolve('missing-unffi-compiler') },
  )
  expect(parsed.declarations).toEqual([])
  expect(parsed.diagnostics[0]?.message).toContain('missing-unffi-compiler')
})

test('diagnostics point to the editor snapshot, including C++', () => {
  const parsed = parseHeaderWithClang(
    { path: 'math.hpp', language: 'c++' },
    { content: '// π\nextern "C" int add(;\n' },
  )
  expect(parsed.diagnostics[0]?.message).toContain('<stdin>:2:')
})
