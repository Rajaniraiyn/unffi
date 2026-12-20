import type { scalars } from './scalars.js'
export { defineSchema, pickSymbols } from './define.js'

export interface CType<T> {
  readonly _type: T
  readonly kind: CTypeKind
}

export type CTypeKind =
  | 'void'
  | 'bool'
  | 'i8'
  | 'i16'
  | 'i32'
  | 'i64'
  | 'u8'
  | 'u16'
  | 'u32'
  | 'u64'
  | 'f32'
  | 'f64'
  | 'cstring'
  | 'pointer'
  | 'buffer'
  | 'function'

declare const PtrBrand: unique symbol
export type Ptr = bigint & { readonly [PtrBrand]: true }

export type InferCType<T extends CType<unknown>> = T extends CType<infer U> ? U : never

export type InferTuple<T extends readonly CType<unknown>[]> = { -readonly [K in keyof T]: InferCType<T[K]> }

export interface CCallback<Args extends readonly CType<unknown>[], Ret extends CType<unknown>> extends CType<
  (...args: InferTuple<Args>) => InferCType<Ret>
> {
  readonly kind: 'function'
  readonly argTypes: Args
  readonly returnType: Ret
}

export { t } from './native-types.js'

export interface CoreT extends Readonly<typeof scalars> {
  readonly isize: CType<bigint>
  readonly usize: CType<bigint>
  readonly bytes: CType<Uint8Array>
  /** Caller-owned UTF-16 code units. Include a terminator for C strings. */
  readonly utf16: CType<Uint16Array>
  /** Narrow a buffer argument to the expected view. No allocation or conversion. */
  view<View extends ArrayBufferView>(): CType<View>
  readonly cstring: CType<string>
  readonly pointer: CType<Ptr | null>
  readonly buffer: CType<ArrayBufferView>
  fn<const Args extends readonly CType<unknown>[], const Ret extends CType<unknown>>(
    args: Args,
    returns: Ret,
  ): CCallback<Args, Ret>
}

export type {
  InferArgs,
  InferResult,
  InferLibrary,
  InferSymbolFn,
  SymbolDef,
  SymbolsSchema,
} from './define.js'
