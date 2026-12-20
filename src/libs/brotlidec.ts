import { defineSchema, t } from '../types.js'
import { libraryPaths, opener } from './shared.js'

export const brotliDecLibraryPaths = libraryPaths('brotlidec', 1)

export const brotliDecSchema = defineSchema({
  BrotliDecoderVersion: { args: [], returns: t.u32 },
  // decoded_size[0] holds output capacity on entry and bytes written on success.
  BrotliDecoderDecompress: {
    args: [t.usize, t.bytes, t.view<BigUint64Array>(), t.bytes],
    returns: t.i32,
  },
})

export const openBrotliDec = opener(brotliDecSchema, brotliDecLibraryPaths)
