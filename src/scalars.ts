import type { CType, CTypeKind } from './ctype.js'

export function c<T>(kind: CTypeKind): CType<T> {
  return { kind } as unknown as CType<T>
}

export const scalars = {
  void: c<void>('void'),
  bool: c<boolean>('bool'),
  i8: c<number>('i8'),
  i16: c<number>('i16'),
  i32: c<number>('i32'),
  i64: c<bigint>('i64'),
  u8: c<number>('u8'),
  u16: c<number>('u16'),
  u32: c<number>('u32'),
  u64: c<bigint>('u64'),
  f32: c<number>('f32'),
  f64: c<number>('f64'),
}
