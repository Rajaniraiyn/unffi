import { moduleSymbols } from '../binding.js'
import { openAdvapi32 } from './advapi32.js'

export const { GetUserNameA } = moduleSymbols(await openAdvapi32())
