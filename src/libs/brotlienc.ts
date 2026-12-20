import { defineSchema, t } from '../types.js'
import { libraryPaths, opener } from './shared.js'

export const brotliEncLibraryPaths = libraryPaths('brotlienc', 1)

export const brotliEncSchema = defineSchema({
  BrotliEncoderVersion: { args: [], returns: t.u32 },
  BrotliEncoderMaxCompressedSize: { args: [t.usize], returns: t.usize },
  // encoded_size[0] holds output capacity on entry and bytes written on success.
  BrotliEncoderCompress: {
    args: [t.i32, t.i32, t.i32, t.usize, t.bytes, t.view<BigUint64Array>(), t.bytes],
    returns: t.i32,
  },
})

export const openBrotliEnc = opener(brotliEncSchema, brotliEncLibraryPaths)
