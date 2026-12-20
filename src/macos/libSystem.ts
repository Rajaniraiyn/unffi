import { posixSchema } from '../system/posix.js'
import type { InferLibrary } from '../define.js'
import { dlopen } from '../runtime.js'
import { resolveBindingLibraryPathSync } from '../paths.js'

export const libSystemLibraryPaths = {
  env: 'UNFFI_LIBSYSTEM_PATH',
  candidates: ['/usr/lib/libSystem.B.dylib', 'libSystem.B.dylib'],
} as const

export const libSystemSchema = posixSchema

export async function openLibSystem(pathOverride?: string): Promise<InferLibrary<typeof libSystemSchema>> {
  return dlopen(
    resolveBindingLibraryPathSync(libSystemLibraryPaths, { platform: 'darwin', pathOverride }),
    libSystemSchema,
  )
}
