import type { InferLibrary, SymbolsSchema } from '../define.js'
import { dlopen } from '../runtime.js'
import { resolveBindingLibraryPathSync } from '../paths.js'
import { t } from '../types.js'

export const winmmSchema = {
  timeGetTime: { args: [], returns: t.u32 },
  waveInGetNumDevs: { args: [], returns: t.u32 },
  waveOutGetNumDevs: { args: [], returns: t.u32 },
  midiInGetNumDevs: { args: [], returns: t.u32 },
  midiOutGetNumDevs: { args: [], returns: t.u32 },
} as const satisfies SymbolsSchema

export const winmmLibraryPaths = {
  env: 'UNFFI_WINMM_PATH',
  candidates: ['winmm.dll'],
} as const

export async function openWinmm(pathOverride?: string): Promise<InferLibrary<typeof winmmSchema>> {
  return dlopen(
    resolveBindingLibraryPathSync(winmmLibraryPaths, { platform: 'win32', pathOverride }),
    winmmSchema,
  )
}
