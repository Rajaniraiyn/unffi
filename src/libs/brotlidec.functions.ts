import { moduleSymbols } from '../binding.js'
import { openBrotliDec } from './brotlidec.js'

export const { BrotliDecoderVersion, BrotliDecoderDecompress } = moduleSymbols(await openBrotliDec())
