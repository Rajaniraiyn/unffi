import { moduleSymbols } from '../binding.js'
import { openPthread } from './pthread.js'

export const { pthread_self, pthread_equal } = moduleSymbols(await openPthread())
