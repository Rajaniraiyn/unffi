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
