import { moduleSymbols } from '../binding.js'
import { openSystemConfiguration } from './SystemConfiguration.js'

export const { SCDynamicStoreCopyProxies } = moduleSymbols(await openSystemConfiguration())
