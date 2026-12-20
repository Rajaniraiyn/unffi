import type { InferLibrary, SymbolsSchema } from '../define.js'
import { dlopen } from '../runtime.js'
import { resolveBindingLibraryPathSync } from '../paths.js'
import { t } from '../types.js'

export const kernel32LibraryPaths = {
  env: 'UNFFI_KERNEL32_PATH',
  candidates: ['kernel32.dll'],
} as const

export const kernel32Schema = {
  GetCurrentProcessId: { args: [], returns: t.u32 },
  GetCurrentThreadId: { args: [], returns: t.u32 },
  GetTickCount64: { args: [], returns: t.u64 },
  lstrlenA: { args: [t.cstring], returns: t.i32 },
  GetTickCount: { args: [], returns: t.u32 },
  GetLastError: { args: [], returns: t.u32 },
  GetConsoleCP: { args: [], returns: t.u32 },
  GetConsoleOutputCP: { args: [], returns: t.u32 },
  GetACP: { args: [], returns: t.u32 },
  GetOEMCP: { args: [], returns: t.u32 },
  QueryPerformanceCounter: { args: [t.view<BigInt64Array>()], returns: t.i32 },
  QueryPerformanceFrequency: { args: [t.view<BigInt64Array>()], returns: t.i32 },
  lstrlenW: { args: [t.utf16], returns: t.i32 },
  lstrcmpA: { args: [t.cstring, t.cstring], returns: t.i32 },
  lstrcmpiA: { args: [t.cstring, t.cstring], returns: t.i32 },
  lstrcmpW: { args: [t.utf16, t.utf16], returns: t.i32 },
  lstrcmpiW: { args: [t.utf16, t.utf16], returns: t.i32 },
  GetComputerNameW: { args: [t.utf16, t.view<Uint32Array>()], returns: t.i32 },
} as const satisfies SymbolsSchema

export async function openKernel32(pathOverride?: string): Promise<InferLibrary<typeof kernel32Schema>> {
  return dlopen(
    resolveBindingLibraryPathSync(kernel32LibraryPaths, { platform: 'win32', pathOverride }),
    kernel32Schema,
  )
}
