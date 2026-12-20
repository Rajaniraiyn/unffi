import { defineSchema, t } from '../types.js'
import { libraryPaths, opener } from './shared.js'

export const lz4LibraryPaths = libraryPaths('lz4', 1)

// LZ4 blocks are binary even though the C API uses char pointers.
// The safe decoders take both the compressed size and output capacity.
export const lz4Schema = defineSchema({
  LZ4_versionNumber: { args: [], returns: t.i32 },
  LZ4_versionString: { args: [], returns: t.cstring },
  LZ4_compressBound: { args: [t.i32], returns: t.i32 },
  LZ4_compress_default: { args: [t.bytes, t.bytes, t.i32, t.i32], returns: t.i32 },
  LZ4_compress_fast: { args: [t.bytes, t.bytes, t.i32, t.i32, t.i32], returns: t.i32 },
  LZ4_decompress_safe: { args: [t.bytes, t.bytes, t.i32, t.i32], returns: t.i32 },
  LZ4_decompress_safe_partial: { args: [t.bytes, t.bytes, t.i32, t.i32, t.i32], returns: t.i32 },
})

export const openLz4 = opener(lz4Schema, lz4LibraryPaths)
