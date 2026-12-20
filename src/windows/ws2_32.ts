import type { InferLibrary, SymbolsSchema } from '../define.js'
import { dlopen } from '../runtime.js'
import { resolveBindingLibraryPathSync } from '../paths.js'
import { t } from '../types.js'

export const winsockLibraryPaths = {
  env: 'UNFFI_WS2_32_PATH',
  candidates: ['ws2_32.dll'],
} as const

// Byte order conversions work without a WSAStartup session.
export const winsockSchema = {
  htons: { args: [t.u16], returns: t.u16 },
  ntohs: { args: [t.u16], returns: t.u16 },
  htonl: { args: [t.u32], returns: t.u32 },
  ntohl: { args: [t.u32], returns: t.u32 },
} as const satisfies SymbolsSchema

export async function openWinsock(pathOverride?: string): Promise<InferLibrary<typeof winsockSchema>> {
  return dlopen(
    resolveBindingLibraryPathSync(winsockLibraryPaths, { platform: 'win32', pathOverride }),
    winsockSchema,
  )
}
