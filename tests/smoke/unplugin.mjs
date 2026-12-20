import assert from 'node:assert/strict'
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { bun } from 'unffi/unplugin'

// Stay inside the package so the bundled module resolves the public exports.
const dir = mkdtempSync(resolve('tests/smoke/bundle-'))
try {
  const header = resolve(dir, 'math.h')
  const entry = resolve(dir, 'entry.js')
  writeFileSync(
    header,
    `#include <stdint.h>
    typedef int32_t value_t;
    typedef value_t (*transform)(value_t);
    value_t apply(transform fn, value_t x);
    int add_i32(int a, int b);`,
  )
  writeFileSync(entry, "export * from 'virtual:unffi/bindings/math'")
  const { outputs } = await Bun.build({
    target: 'bun',
    entrypoints: [entry],
    external: ['unffi', 'unffi/*'],
    plugins: [bun({ entries: [{ name: 'math', header, libraryNames: [resolve('.fixtures/math')] }] })],
  })
  const bundle = resolve(dir, 'bundle.mjs')
  await Bun.write(bundle, outputs[0])
  const { openMath } = await import(bundle)
  const lib = await openMath()
  try {
    assert.equal(lib.symbols.add_i32(20, 22), 42)
    assert.equal(
      lib.symbols.apply((x) => x * 2, 21),
      42,
    )
  } finally {
    lib[Symbol.dispose]()
  }
} finally {
  rmSync(dir, { recursive: true, force: true })
}
