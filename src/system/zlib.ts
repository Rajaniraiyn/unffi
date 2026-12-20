import type { SymbolsSchema } from '../define.js'
import { t } from '../types.js'

export const zlibSchema = {
  zlibVersion: { args: [], returns: t.cstring },
  zlibCompileFlags: { args: [], returns: t.usize },
  compressBound: { args: [t.usize], returns: t.usize },
  adler32: { args: [t.usize, t.bytes, t.u32], returns: t.usize },
  crc32: { args: [t.usize, t.bytes, t.u32], returns: t.usize },
  compress: { args: [t.bytes, t.view<BigUint64Array>(), t.bytes, t.usize], returns: t.i32 },
  compress2: { args: [t.bytes, t.view<BigUint64Array>(), t.bytes, t.usize, t.i32], returns: t.i32 },
  uncompress: { args: [t.bytes, t.view<BigUint64Array>(), t.bytes, t.usize], returns: t.i32 },
} as const satisfies SymbolsSchema
