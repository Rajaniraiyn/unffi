import { moduleSymbols } from '../binding.js'
import { openZstd } from './zstd.js'

export const {
  ZSTD_versionNumber,
  ZSTD_versionString,
  ZSTD_minCLevel,
  ZSTD_maxCLevel,
  ZSTD_compressBound,
  ZSTD_compress,
  ZSTD_decompress,
  ZSTD_getFrameContentSize,
  ZSTD_findFrameCompressedSize,
  ZSTD_isError,
  ZSTD_getErrorName,
} = moduleSymbols(await openZstd())
