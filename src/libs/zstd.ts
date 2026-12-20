import { defineSchema, t } from '../types.js'
import { libraryPaths, opener } from './shared.js'

export const zstdLibraryPaths = libraryPaths('zstd', 1)

// Check size_t results with ZSTD_isError. Frame content size instead
// uses the unsigned 64-bit sentinels for unknown and invalid frames.
export const zstdSchema = defineSchema({
  ZSTD_versionNumber: { args: [], returns: t.u32 },
  ZSTD_versionString: { args: [], returns: t.cstring },
  ZSTD_minCLevel: { args: [], returns: t.i32 },
  ZSTD_maxCLevel: { args: [], returns: t.i32 },
  ZSTD_compressBound: { args: [t.usize], returns: t.usize },
  ZSTD_compress: { args: [t.bytes, t.usize, t.bytes, t.usize, t.i32], returns: t.usize },
  ZSTD_decompress: { args: [t.bytes, t.usize, t.bytes, t.usize], returns: t.usize },
  ZSTD_getFrameContentSize: { args: [t.bytes, t.usize], returns: t.u64 },
  ZSTD_findFrameCompressedSize: { args: [t.bytes, t.usize], returns: t.usize },
  ZSTD_isError: { args: [t.usize], returns: t.u32 },
  ZSTD_getErrorName: { args: [t.usize], returns: t.cstring },
})

export const openZstd = opener(zstdSchema, zstdLibraryPaths)
