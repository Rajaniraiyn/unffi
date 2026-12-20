import { moduleSymbols } from '../binding.js'
import { openKernel32 } from './kernel32.js'

export const {
  GetCurrentProcessId,
  GetCurrentThreadId,
  GetTickCount64,
  lstrlenA,
  GetTickCount,
  GetLastError,
  GetConsoleCP,
  GetConsoleOutputCP,
  GetACP,
  GetOEMCP,
  QueryPerformanceCounter,
  QueryPerformanceFrequency,
  lstrlenW,
  lstrcmpA,
  lstrcmpiA,
  lstrcmpW,
  lstrcmpiW,
  GetComputerNameW,
} = moduleSymbols(await openKernel32())
