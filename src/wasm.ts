import type { InferLibrary, SymbolDef } from './define.js'
import type { CType, CTypeKind } from './ctype.js'
import { scalars as t } from './scalars.js'

export { defineSchema, pickSymbols } from './define.js'
export type { InferArgs, InferResult, InferLibrary } from './define.js'

export { t }

type Scalar = number | bigint | boolean
export type WasmSchema = Record<
  string,
  {
    readonly args: readonly CType<Scalar>[]
    readonly returns: CType<Scalar | void>
    readonly async?: boolean
  }
>

function convert(kind: CTypeKind, value: number | bigint): Scalar | void {
  switch (kind) {
    case 'void':
      return
    case 'bool':
      return Boolean(value)
    case 'i8':
      return (Number(value) << 24) >> 24
    case 'u8':
      return Number(value) & 255
    case 'i16':
      return (Number(value) << 16) >> 16
    case 'u16':
      return Number(value) & 65535
    case 'u32':
      return Number(value) >>> 0
    case 'u64':
      return BigInt.asUintN(64, value as bigint)
    default:
      return value
  }
}

function validate(name: string, type: CType<unknown>, result = false) {
  if ('nativeWidth' in type || !Object.hasOwn(t, type.kind) || (!result && type.kind === 'void')) {
    throw new TypeError(`[unffi/wasm] ${name} requires fixed-width scalar types`)
  }
}

type Call = (...args: (number | bigint)[]) => number | bigint

function wrap(name: string, def: SymbolDef, calls: Map<string, Call>) {
  validate(name, def.returns, true)
  const narrow: [number, CTypeKind][] = []
  def.args.forEach((type, i) => {
    validate(name, type)
    if (['i8', 'u8', 'i16', 'u16', 'bool'].includes(type.kind)) narrow.push([i, type.kind])
  })
  const result = def.returns.kind
  function invoke(...args: (number | bigint)[]) {
    const call = calls.get(name)
    if (!call) throw new Error('[unffi/wasm] Library is closed')
    for (const [i, kind] of narrow) args[i] = Number(convert(kind, args[i]!))
    return convert(result, call(...args))
  }
  return def.async ? async (...args: (number | bigint)[]) => invoke(...args) : invoke
}

/** Bind scalar exports from an already instantiated WebAssembly module. */
export function bindWasm<const S extends WasmSchema>(
  exports: Readonly<Record<string, unknown>>,
  schema: S,
): InferLibrary<S> {
  const calls = new Map<string, Call>()
  const symbols = Object.create(null)
  for (const [name, def] of Object.entries(schema)) {
    const fn = exports[name]
    if (!Object.hasOwn(exports, name) || typeof fn !== 'function') {
      throw new TypeError(`[unffi/wasm] Missing function export "${name}"`)
    }
    if (fn.length !== def.args.length) throw new TypeError(`[unffi/wasm] Wrong argument count for "${name}"`)
    calls.set(name, fn as Call)
    symbols[name] = wrap(name, def, calls)
  }
  function close() {
    calls.clear()
  }
  return {
    symbols,
    close,
    [Symbol.dispose]: close,
    async [Symbol.asyncDispose]() {
      close()
    },
  }
}
