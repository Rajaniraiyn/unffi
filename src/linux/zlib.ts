import type { InferLibrary } from '../define.js'
import { dlopen } from '../runtime.js'
import { resolveBindingLibraryPathSync } from '../paths.js'
import { zlibSchema } from '../system/zlib.js'

export { zlibSchema }

export const zlibLibraryPaths = {
  env: 'UNFFI_ZLIB_PATH',
  candidates: ['libz.so.1'],
} as const

export async function openZlib(pathOverride?: string): Promise<InferLibrary<typeof zlibSchema>> {
  return dlopen(
    resolveBindingLibraryPathSync(zlibLibraryPaths, { platform: 'linux', pathOverride }),
    zlibSchema,
  )
}
