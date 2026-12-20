import assert from 'node:assert/strict'
import process from 'node:process'
const { dlopen, t } = await import(globalThis.Deno ? '../../dist/adapters/deno.js' : 'unffi')

const ext = process.platform === 'darwin' ? 'dylib' : 'so'

const lib = await dlopen('/tmp/unffi_math.' + ext, {
  add_i32: { args: [t.i32,  t.i32  ], returns: t.i32     },
  add_i64: { args: [t.i64,  t.i64  ], returns: t.i64     },
  add_f64: { args: [t.f64,  t.f64  ], returns: t.f64     },
  gt_i32:  { args: [t.i32,  t.i32  ], returns: t.bool    },
  greet:   { args: [t.cstring       ], returns: t.cstring },
  identity_i32: { args: [t.i32], returns: t.i32, async: true },
  noop:    { args: [                 ], returns: t.void   },
  sum_i32: { args: [t.buffer, t.i32 ], returns: t.i32    },
})

assert.strictEqual(lib.symbols.add_i32(10, 20), 30)
assert.strictEqual(lib.symbols.add_i64(1n, 2n), 3n)
assert.strictEqual(lib.symbols.add_f64(1.5, 2.5), 4.0)
assert.strictEqual(lib.symbols.gt_i32(5, 3), true)
assert.strictEqual(lib.symbols.gt_i32(3, 5), false)
assert.strictEqual(lib.symbols.greet('World'), 'Hello, World')
assert.equal(lib.symbols.greet('Ω🌎'), 'Hello, Ω🌎')
assert.strictEqual(lib.symbols.noop(), undefined)

const arr = new Int32Array([99, 1, 2, 3, 4, 5]).subarray(1)
assert.strictEqual(lib.symbols.sum_i32(arr, arr.length), 15)

const lib2 = await dlopen('/tmp/unffi_math.' + ext, {
  apply:       { args: [t.fn([t.i32], t.i32), t.i32], returns: t.i32 },
  same_callback: { args: [t.fn([t.i32], t.i32)], returns: t.bool },
  with_message: { args: [t.fn([t.cstring], t.void), t.cstring], returns: t.void },
})
assert.strictEqual(lib2.symbols.apply((x) => x * 2, 5), 10)
const increment = x => x + 1
lib2.symbols.same_callback(increment)
assert.equal(lib2.symbols.same_callback(increment), true)
assert.equal(lib2.symbols.same_callback(x => x - 1), false)
let received = null
lib2.symbols.with_message((msg) => { received = msg; }, 'hello')
assert.strictEqual(received, 'hello')

const pending = lib.symbols.identity_i32(42)
assert.ok(pending instanceof Promise)
assert.equal(await pending, 42)
lib2.close()
lib.close()

if (t.koffi) {
  const wide = dlopen('/tmp/unffi_math', {
    first_utf16: { args: [t.koffi.str16], returns: t.u32 },
  })
  try {
    assert.equal(wide.symbols.first_utf16('Ω'), 0x03a9)
  } finally {
    wide.close()
  }
}
console.log('OK')
