import { moduleSymbols } from '../binding.js'
import { openZlib } from './zlib.js'

export const {
  zlibVersion,
  zlibCompileFlags,
  compressBound,
  adler32,
  crc32,
  compress,
  compress2,
  uncompress,
} = moduleSymbols(await openZlib())
