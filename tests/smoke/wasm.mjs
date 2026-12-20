import { t as native } from '../../dist/types.js'
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { bindWasm, t } from '../../dist/wasm.js'

const { instance } = await WebAssembly.instantiate(await readFile('.fixtures/math.wasm'))
const lib = bindWasm(instance.exports, {
  add: { args: [t.i32, t.i32], returns: t.i32 },
  bits: { args: [], returns: t.u32 },
  wide: { args: [], returns: t.u64, async: true },
  invert: { args: [t.bool], returns: t.bool },
  promote: { args: [t.i8], returns: t.i32 },
})
assert.equal(lib.symbols.add(20, 22), 42)
assert.equal(lib.symbols.bits(), 4294967295)
assert.equal(await lib.symbols.wide(), 18446744073709551615n)
assert.equal(lib.symbols.invert(true), false)
assert.equal(lib.symbols.promote(255), -1)
assert.throws(() => bindWasm(instance.exports, { missing: { args: [], returns: t.i32 } }), /Missing/)
assert.throws(() => bindWasm(instance.exports, { add: { args: [], returns: t.i32 } }), /argument count/)
assert.throws(() => bindWasm(instance.exports, { bits: { args: [], returns: native.usize } }), /fixed-width/)
await lib[Symbol.asyncDispose]()
assert.throws(() => lib.symbols.bits(), /closed/)
await assert.rejects(lib.symbols.wide(), /closed/)
