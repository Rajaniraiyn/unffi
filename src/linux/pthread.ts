import type { InferLibrary, SymbolsSchema } from '../define.js'
import { dlopen } from '../runtime.js'
import { resolveBindingLibraryPathSync } from '../paths.js'
import { t } from '../types.js'

export const pthreadLibraryPaths = {
  env: 'UNFFI_PTHREAD_PATH',
  candidates: ['libpthread.so.0'],
} as const

export const pthreadSchema = {
  pthread_self: { args: [], returns: t.usize },
  pthread_equal: { args: [t.usize, t.usize], returns: t.i32 },
} as const satisfies SymbolsSchema

export async function openPthread(pathOverride?: string): Promise<InferLibrary<typeof pthreadSchema>> {
  return dlopen(
    resolveBindingLibraryPathSync(pthreadLibraryPaths, { platform: 'linux', pathOverride }),
    pthreadSchema,
  )
}
