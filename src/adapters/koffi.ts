import { library } from '../library.js'
import { CallbackRegistry } from './callbacks.js'
import { createRequire } from 'node:module'
// eslint-disable-next-line @typescript-eslint/ban-ts-comment
/** @ts-ignore Consumers can omit the optional Koffi package when using native Node FFI. */
import type koffi from 'koffi'
import type { SymbolsSchema, InferLibrary } from '../define.js'
import type { CCallback, CType, CTypeKind, CoreT } from '../types.js'
import { resolveLibraryPathSync } from '../paths.js'
import { t as coreT } from '../types.js'
import { runtimeHint } from './hints.js'

export type { CType, CCallback, CTypeKind, Ptr, InferCType, InferTuple, CoreT } from '../types.js'
export { defineSchema, pickSymbols } from '../define.js'
export type { InferArgs, InferResult, SymbolDef, SymbolsSchema, InferSymbolFn } from '../define.js'
export type { InferLibrary }

const require = createRequire(import.meta.url)
let loaded: typeof koffi | undefined
function getKoffi(): typeof koffi {
  try {
    return (loaded ??= require('koffi'))
  } catch (cause) {
    throw new Error(
      '[unffi/node] Could not load the optional koffi backend. Install koffi for this platform.',
      { cause },
    )
  }
}

type KoffiTypeSpec = Parameters<typeof koffi.sizeof>[0]
type NativeType = Exclude<KoffiTypeSpec, string>
type CallbackHandle = ReturnType<typeof koffi.register>

type KoffiStructDef = Parameters<typeof koffi.struct>[0] extends infer P
  ? P extends Record<string, unknown>
    ? P
    : Record<string, KoffiTypeSpec>
  : Record<string, KoffiTypeSpec>

// koffi.d.ts overlapping overloads make Parameters<typeof koffi.array>[2] resolve wrong
type KoffiArrayHint = 'Array' | 'Typed' | 'String'

const nativeKoffiType = new WeakMap<CType<unknown>, NativeType>()

function brand<T>(native: NativeType): CType<T> {
  const ct = { kind: 'koffi:native' as CTypeKind } as CType<T>
  nativeKoffiType.set(ct as CType<unknown>, native)
  return ct
}

// An unresolved optional import yields any. Only expose the extension with real types.
export type KoffiT = string extends keyof typeof koffi ? CoreT : WithKoffi

interface WithKoffi extends CoreT {
  readonly koffi: {
    /** UTF-16 string for Windows APIs that use wide strings (koffi `str16`). */
    readonly str16: CType<string>
    /** Pointer-sized unsigned integer, returns `bigint` (koffi `uintptr_t`). */
    readonly uintptr: CType<bigint>
    /** Pointer-sized signed integer, returns `bigint`  (koffi `intptr_t`). */
    readonly intptr: CType<bigint>
    /** Build a struct type from a field map.
     *
     * ```ts
     * const Point = t.koffi.struct<{ x: number; y: number }>({ x: 'float64', y: 'float64' })
     * ``` */
    struct<T = Record<string, unknown>>(def: KoffiStructDef): CType<T>
    struct<T = Record<string, unknown>>(name: string, def: KoffiStructDef): CType<T>
    /** Build a fixed-length array type. */
    array<T = unknown>(ref: CType<T> | KoffiTypeSpec, len: number, hint?: KoffiArrayHint): CType<T[]>
    /** Build a pointer-to-type. */
    pointer<T>(ref: CType<T> | KoffiTypeSpec): CType<T>
    /** Mark a parameter as output-only (caller passes a 1-element array; koffi writes index 0). */
    out<T>(ref: CType<T> | KoffiTypeSpec): CType<[T]>
    /** Mark a parameter as input+output. */
    inout<T>(ref: CType<T> | KoffiTypeSpec): CType<[T]>
    /** Opaque pointer type (foreign handle). */
    opaque(name?: string): CType<unknown>
    /** Alias a type under a new name. */
    alias<T>(name: string, ref: CType<T> | KoffiTypeSpec): CType<T>
    /** Encode a JS string into an ArrayBuffer of the given type (default `str` / UTF-8). */
    encode(value: string, type?: KoffiTypeSpec): ArrayBuffer
    /** Decode a pointer / buffer back to a JS value. */
    decode<T = unknown>(ref: unknown, type: CType<T> | KoffiTypeSpec): T
    /** Free memory allocated by `koffi.alloc` or returned as `disposable`. */
    free(ref: unknown): void
    /** Direct access to the raw koffi module (escape hatch). */
    readonly raw: typeof koffi
  }
}

const coreKoffiTypes: Record<Exclude<CTypeKind, 'function'>, KoffiTypeSpec> = {
  void: 'void',
  bool: 'bool',
  i8: 'int8',
  i16: 'int16',
  i32: 'int32',
  i64: 'int64',
  u8: 'uint8',
  u16: 'uint16',
  u32: 'uint32',
  u64: 'uint64',
  f32: 'float32',
  f64: 'float64',
  cstring: 'str', // koffi auto-encodes/decodes UTF-8 string ↔ char* (verified)
  pointer: 'void *',
  buffer: 'void *', // TypedArrays are passed zero-copy
}

const koffiNamedExtras: Record<string, KoffiTypeSpec> = {
  'koffi:str16': 'str16',
  'koffi:uintptr': 'uintptr_t',
  'koffi:intptr': 'intptr_t',
}

export function getKoffiType(type: CType<unknown> | string): KoffiTypeSpec {
  if (typeof type !== 'string') {
    const native = nativeKoffiType.get(type as CType<unknown>)
    if (native !== undefined) return native
    return resolveKind(type.kind)
  }
  return resolveKind(type)
}

function resolveKind(kind: string): KoffiTypeSpec {
  if (kind in coreKoffiTypes) return coreKoffiTypes[kind as keyof typeof coreKoffiTypes]
  if (kind in koffiNamedExtras) return koffiNamedExtras[kind]!
  if (kind === 'function') return 'void *'
  if (kind === 'koffi:native')
    throw new Error('[unffi/koffi] Internal: koffi:native type missing NativeType payload')
  throw new Error(`[unffi/koffi] Unsupported FFI type "${kind}". ${runtimeHint(kind, 'node')}`)
}

function toSpec(ref: CType<unknown> | KoffiTypeSpec): KoffiTypeSpec {
  if (typeof ref === 'string') return ref
  return 'kind' in ref ? getKoffiType(ref) : ref
}

function asPointer(ref: CType<unknown> | KoffiTypeSpec): NativeType {
  return getKoffi().pointer(toSpec(ref))
}

function shouldNormalizeBigIntReturn(type: CType<unknown>): boolean {
  const kind = type.kind as string
  return kind === 'i64' || kind === 'u64' || kind === 'koffi:uintptr' || kind === 'koffi:intptr'
}

function normalizeReturnValue(type: CType<unknown>, value: unknown): unknown {
  return shouldNormalizeBigIntReturn(type) && typeof value === 'number' ? BigInt(value) : value
}

const koffiExtensions: KoffiT['koffi'] = {
  str16: { kind: 'koffi:str16' } as unknown as CType<string>,
  uintptr: { kind: 'koffi:uintptr' } as unknown as CType<bigint>,
  intptr: { kind: 'koffi:intptr' } as unknown as CType<bigint>,

  struct<T>(a: string | KoffiStructDef, b?: KoffiStructDef): CType<T> {
    const native = typeof a === 'string' ? getKoffi().struct(a, b!) : getKoffi().struct(a as KoffiStructDef)
    return brand<T>(native)
  },

  array<T>(ref: CType<T> | KoffiTypeSpec, len: number, hint?: KoffiArrayHint): CType<T[]> {
    const native =
      hint === undefined ? getKoffi().array(toSpec(ref), len) : getKoffi().array(toSpec(ref), len, hint)
    return brand<T[]>(native)
  },

  pointer<T>(ref: CType<T> | KoffiTypeSpec): CType<T> {
    return brand<T>(getKoffi().pointer(toSpec(ref)))
  },

  out<T>(ref: CType<T> | KoffiTypeSpec): CType<[T]> {
    return brand<[T]>(getKoffi().out(asPointer(ref)))
  },

  inout<T>(ref: CType<T> | KoffiTypeSpec): CType<[T]> {
    return brand<[T]>(getKoffi().inout(asPointer(ref)))
  },

  opaque(name?: string): CType<unknown> {
    return brand<unknown>(name === undefined ? getKoffi().opaque() : getKoffi().opaque(name))
  },

  alias<T>(name: string, ref: CType<T> | KoffiTypeSpec): CType<T> {
    return brand<T>(getKoffi().alias(name, toSpec(ref)))
  },

  encode(value: string, type: KoffiTypeSpec = 'str'): ArrayBuffer {
    const slot = getKoffi().sizeof(type)
    const size = slot > 0 ? Math.max(slot, value.length + 1) : value.length + 1
    const buf = new ArrayBuffer(size)
    getKoffi().encode(buf, type, value)
    return buf
  },

  decode<T>(ref: unknown, type: CType<T> | KoffiTypeSpec): T {
    return getKoffi().decode(ref, toSpec(type)) as T
  },

  free(ref) {
    getKoffi().free(ref)
  },
  get raw() {
    return getKoffi()
  },
}

export const t: KoffiT = Object.assign({}, coreT, { koffi: koffiExtensions })

type CallbackDef = { i: number; ptr: NativeType; cb: CCallback<readonly CType<unknown>[], CType<unknown>> }

// One native prototype per signature token, shared across repeated opens.
const callbackTypes = new WeakMap<CallbackDef['cb'], NativeType>()

function callbackType(cb: CallbackDef['cb']): NativeType {
  const cached = callbackTypes.get(cb)
  if (cached) return cached
  const koffi = getKoffi()
  const proto = koffi.proto(getKoffiType(cb.returnType), cb.argTypes.map(getKoffiType))
  const ptr = koffi.pointer(proto)
  callbackTypes.set(cb, ptr)
  return ptr
}

export function dlopen<const S extends SymbolsSchema>(path: string, schema: S): InferLibrary<S> {
  const resolvedPath = resolveLibraryPathSync(path)
  const lib = getKoffi().load(resolvedPath)
  const symbols: Record<string, (...args: unknown[]) => unknown> = {}
  let callbacks: CallbackRegistry<CallbackHandle> | undefined

  const unload = () => {
    const maybeLib = lib as unknown as { unload?: () => void }
    maybeLib.unload?.()
  }
  try {
    for (const [name, def] of Object.entries(schema)) {
      // Per-callback proto-pointer types, indexed by arg position.
      let callbackDefs: CallbackDef[] | undefined

      const argTypes: KoffiTypeSpec[] = def.args.map((a: CType<unknown>, i: number) => {
        if (a.kind === 'function') {
          const cb = a as CCallback<readonly CType<unknown>[], CType<unknown>>
          const ptr = callbackType(cb)
          callbackDefs ??= []
          callbackDefs.push({ i, cb, ptr })
          return ptr
        }
        return getKoffiType(a)
      })

      const retType = getKoffiType(def.returns)
      const fn = lib.func(name, retType, argTypes)
      const returns = def.returns as CType<unknown>

      const defs = callbackDefs
      if (!defs) {
        symbols[name] = def.async
          ? (...callArgs: unknown[]) =>
              new Promise<unknown>((resolve, reject) =>
                fn.async(...callArgs, (err: Error | null, result: unknown) =>
                  err ? reject(err) : resolve(normalizeReturnValue(returns, result)),
                ),
              )
          : shouldNormalizeBigIntReturn(returns)
            ? (...callArgs: unknown[]) => normalizeReturnValue(returns, fn(...callArgs))
            : fn
        continue
      }

      const registry = (callbacks ??= new CallbackRegistry<CallbackHandle>())
      symbols[name] = def.async
        ? (...callArgs: unknown[]) => {
            const wrapped = wrapCallbacks(callArgs, defs, registry)
            return new Promise<unknown>((resolve, reject) =>
              fn.async(...wrapped, (err: Error | null, result: unknown) =>
                err ? reject(err) : resolve(normalizeReturnValue(returns, result)),
              ),
            )
          }
        : (...callArgs: unknown[]) =>
            normalizeReturnValue(returns, fn(...wrapCallbacks(callArgs, defs, registry)))
    }
  } catch (error) {
    unload()
    throw error
  }

  return library<S>(symbols, () => {
    try {
      callbacks?.close((reg) => {
        try {
          getKoffi().unregister(reg)
        } catch {
          /* already gone */
        }
      })
    } finally {
      unload()
    }
  })
}

function wrapCallbacks(
  args: unknown[],
  defs: CallbackDef[],
  callbacks: CallbackRegistry<CallbackHandle>,
): unknown[] {
  const wrapped = args
  for (const { i, cb, ptr } of defs) {
    const userFn = args[i] as (...a: unknown[]) => unknown
    const cache = callbacks.forType(cb)
    const existing = cache.get(userFn)
    if (existing !== undefined) {
      wrapped[i] = existing
      continue
    }
    const reg = getKoffi().register(userFn, ptr)
    cache.set(userFn, reg)
    wrapped[i] = reg
  }
  return wrapped
}
