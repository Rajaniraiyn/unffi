import type { SymbolsSchema } from './define.js'

export interface CType<T> {
  readonly _type: T
  readonly kind: CTypeKind
}

export type CTypeKind =
  | 'void' | 'bool'
  | 'i8' | 'i16' | 'i32' | 'i64'
  | 'u8' | 'u16' | 'u32' | 'u64'
  | 'f32' | 'f64'
  | 'cstring' | 'pointer' | 'buffer'
  | 'function'

declare const PtrBrand: unique symbol
export type Ptr = bigint & { readonly [PtrBrand]: true }

function c<T>(kind: CTypeKind): CType<T> {
  return { kind } as unknown as CType<T>
}

export type InferCType<T extends CType<unknown>> = T extends CType<infer U> ? U : never

export type InferTuple<T extends readonly CType<unknown>[]> =
  { -readonly [K in keyof T]: InferCType<T[K]> }

export interface CCallback<
  Args extends readonly CType<unknown>[],
  Ret extends CType<unknown>,
> extends CType<(...args: InferTuple<Args>) => InferCType<Ret>> {
  readonly kind: 'function'
  readonly argTypes: Args
  readonly returnType: Ret
}

// All supported system bindings use a 64-bit ABI. Fail at signature
// translation on 32-bit hosts instead of passing an incorrectly sized value.
function word(kind: 'i64' | 'u64'): CType<bigint> {
  if (typeof process === 'undefined' || !['ia32', 'arm', 'mips', 'mipsel', 'ppc', 's390'].includes(process.arch)) {
    return c<bigint>(kind)
  }
  return {
    get kind(): CTypeKind {
      throw new Error('[unffi] isize and usize require a 64-bit ABI')
    },
  } as CType<bigint>
}

export interface CoreT {
  readonly isize: CType<bigint>
  readonly usize: CType<bigint>
  readonly bytes: CType<Uint8Array>
  /** Caller-owned UTF-16 code units. Include a terminator for C strings. */
  readonly utf16: CType<Uint16Array>
  /** Narrow a buffer argument to the expected view. No allocation or conversion. */
  view<View extends ArrayBufferView>(): CType<View>
  readonly void:    CType<void>
  readonly bool:    CType<boolean>
  readonly i8:      CType<number>
  readonly i16:     CType<number>
  readonly i32:     CType<number>
  readonly i64:     CType<bigint>
  readonly u8:      CType<number>
  readonly u16:     CType<number>
  readonly u32:     CType<number>
  readonly u64:     CType<bigint>
  readonly f32:     CType<number>
  readonly f64:     CType<number>
  readonly cstring: CType<string>
  readonly pointer: CType<Ptr | null>
  readonly buffer:  CType<ArrayBufferView>
  fn<const Args extends readonly CType<unknown>[], const Ret extends CType<unknown>>(
    args: Args,
    returns: Ret,
  ): CCallback<Args, Ret>
}

export const t: CoreT = {
  isize: word('i64'),
  usize: word('u64'),
  bytes: c<Uint8Array>('buffer'),
  utf16: c<Uint16Array>('buffer'),
  view<View extends ArrayBufferView>() { return c<View>('buffer') },
  void:    c<void>('void'),
  bool:    c<boolean>('bool'),
  i8:      c<number>('i8'),
  i16:     c<number>('i16'),
  i32:     c<number>('i32'),
  i64:     c<bigint>('i64'),
  u8:      c<number>('u8'),
  u16:     c<number>('u16'),
  u32:     c<number>('u32'),
  u64:     c<bigint>('u64'),
  f32:     c<number>('f32'),
  f64:     c<number>('f64'),
  cstring: c<string>('cstring'),
  pointer: c<Ptr | null>('pointer'),
  buffer:  c<ArrayBufferView>('buffer'),
  fn<const Args extends readonly CType<unknown>[], const Ret extends CType<unknown>>(
    args: Args,
    returns: Ret,
  ): CCallback<Args, Ret> {
    return { kind: 'function', argTypes: args, returnType: returns } as unknown as CCallback<Args, Ret>
  },
}

export type { InferArgs, InferResult, InferLibrary, InferSymbolFn, SymbolDef, SymbolsSchema } from './define.js'

/** Preserve tuple and literal inference for schemas defined outside dlopen. */
export function defineSchema<const S extends SymbolsSchema>(schema: S): S {
  return schema
}

/** Bind only the symbols a caller uses, preserving their exact signatures. */
export function pickSymbols<S extends SymbolsSchema, const K extends keyof S & string>(
  schema: S, ...names: K[]
): Pick<S, K> {
  return Object.fromEntries(names.map(name => {
    if (!Object.hasOwn(schema, name)) throw new TypeError(`[unffi] Unknown symbol "${name}"`)
    return [name, schema[name]]
  })) as Pick<S, K>
}
