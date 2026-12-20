import { moduleSymbols } from '../binding.js'
import { openCoreFoundation } from './CoreFoundation.js'

export const {
  CFAbsoluteTimeGetCurrent,
  CFStringGetTypeID,
  CFRelease,
  CFArrayGetTypeID,
  CFBooleanGetTypeID,
  CFDataGetTypeID,
  CFDateGetTypeID,
  CFDictionaryGetTypeID,
  CFNumberGetTypeID,
  CFSetGetTypeID,
  CFURLGetTypeID,
} = moduleSymbols(await openCoreFoundation())
