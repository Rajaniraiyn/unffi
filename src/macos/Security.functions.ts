import { moduleSymbols } from '../binding.js'
import { openSecurity } from './Security.js'

export const { SecRandomCopyBytes } = moduleSymbols(await openSecurity())
