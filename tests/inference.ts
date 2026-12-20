import { t, type InferLibrary, type SymbolsSchema } from '../src/adapters/node.js'

declare const asyncFlag: boolean
export const schema = {
  apply: { args: [t.fn([t.i32], t.i32), t.i32], returns: t.i32 },
  read: { args: [], returns: t.u64, async: true },
  maybe: { args: [], returns: t.bool, async: asyncFlag },
} as const satisfies SymbolsSchema

declare const lib: InferLibrary<typeof schema>
export const result: number = lib.symbols.apply((x) => x + 1, 1)
export const pending: Promise<bigint> = lib.symbols.read()
export const maybe: boolean | Promise<boolean> = lib.symbols.maybe()
// @ts-expect-error A runtime-selected async flag may yield a promise.
export const syncOnly: boolean = lib.symbols.maybe()
// @ts-expect-error Callback return type must match i32.
lib.symbols.apply((x) => String(x), 1)
// @ts-expect-error Missing second argument.
lib.symbols.apply((x) => x)

import { defineSchema, pickSymbols, type InferArgs, type InferResult } from '../src/types.js'
import { zlibSchema } from '../src/linux/zlib.js'

export const typed = defineSchema({
  sum: { args: [t.view<Int32Array>(), t.usize], returns: t.isize },
  len: { args: [t.utf16], returns: t.i32 },
})
export const sumArgs: InferArgs<typeof typed.sum> = [new Int32Array(1), 1n]
export const sumResult: InferResult<typeof typed.sum> = 1n
// @ts-expect-error UTF-16 arguments require code units.
export const narrow: InferArgs<typeof typed.len> = [new Uint8Array(1)]
export const subset = pickSymbols(zlibSchema, 'crc32', 'compress2')
declare const zip: InferLibrary<typeof subset>
zip.symbols.crc32(0n, new Uint8Array(3), 3)
// @ts-expect-error The output size is a pointer to an unsigned 64-bit integer.
zip.symbols.compress2(new Uint8Array(16), new Uint32Array(1), new Uint8Array(3), 3n, 6)
// @ts-expect-error Not included in the selection.
void zip.symbols.uncompress
// @ts-expect-error Unknown symbol.
pickSymbols(zlibSchema, 'missing')

// The optional package is present in this checkout, so its own API stays typed.
export const nativeSize: number = t.koffi.raw.sizeof('int')
// @ts-expect-error Koffi type names must be strings or native type objects.
t.koffi.raw.sizeof(42)
