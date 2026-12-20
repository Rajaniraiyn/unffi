import { moduleSymbols } from '../binding.js'
import { openLibdl } from './libdl.js'

export const { dlerror } = moduleSymbols(await openLibdl())
