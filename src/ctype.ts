import type { scalars } from './scalars.js'
export interface CType<T> {
  readonly _type: T
  readonly kind: CTypeKind
  /** Optional buffer layout for schema inspectors and generated docs. */
  readonly viewName?: string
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

export interface CoreT extends Readonly<typeof scalars> {
  readonly isize: CType<bigint>
  readonly usize: CType<bigint>
  readonly bytes: CType<Uint8Array>
  /** Caller-owned UTF-16 code units. Include a terminator for C strings. */
  readonly utf16: CType<Uint16Array>
  /** Pass a constructor to preserve the layout in metadata. Calls use the original view. */
  view<View extends ArrayBufferView>(type?: { readonly prototype: View; readonly name: string }): CType<View>
  readonly cstring: CType<string>
  readonly pointer: CType<Ptr | null>
  readonly buffer: CType<ArrayBufferView>
  fn<const Args extends readonly CType<unknown>[], const Ret extends CType<unknown>>(
    args: Args,
    returns: Ret,
  ): CCallback<Args, Ret>
}
