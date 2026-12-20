import { moduleSymbols } from '../binding.js'
import { openBrotliEnc } from './brotlienc.js'

export const { BrotliEncoderVersion, BrotliEncoderMaxCompressedSize, BrotliEncoderCompress } = moduleSymbols(
  await openBrotliEnc(),
)
