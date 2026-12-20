import { moduleSymbols } from '../binding.js'
import { openLz4 } from './lz4.js'

export const {
  LZ4_versionNumber,
  LZ4_versionString,
  LZ4_compressBound,
  LZ4_compress_default,
  LZ4_compress_fast,
  LZ4_decompress_safe,
  LZ4_decompress_safe_partial,
} = moduleSymbols(await openLz4())
