import { t, type InferLibrary, type SymbolsSchema } from '../src/adapters/node.js'

declare const asyncFlag: boolean
export const schema = {
  apply: { args: [t.fn([t.i32], t.i32), t.i32], returns: t.i32 },
  read: { args: [], returns: t.u64, async: true },
  maybe: { args: [], returns: t.bool, async: asyncFlag },
} as const satisfies SymbolsSchema

declare const lib: InferLibrary<typeof schema>
export const result: number = lib.symbols.apply(x => x + 1, 1)
export const pending: Promise<bigint> = lib.symbols.read()
export const maybe: boolean | Promise<boolean> = lib.symbols.maybe()
// @ts-expect-error A runtime-selected async flag may yield a promise.
export const syncOnly: boolean = lib.symbols.maybe()
// @ts-expect-error Callback return type must match i32.
lib.symbols.apply(x => String(x), 1)
// @ts-expect-error Missing second argument.
lib.symbols.apply(x => x)
