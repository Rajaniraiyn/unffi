import { moduleSymbols } from '../binding.js'
import { openUser32 } from './user32.js'

export const { GetSystemMetrics, GetDoubleClickTime, GetMessageTime, GetSysColor, GetKeyboardType } =
  moduleSymbols(await openUser32())
