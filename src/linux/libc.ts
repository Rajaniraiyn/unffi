import { posixSchema } from '../system/posix.js'
import type { InferLibrary } from '../define.js'
import { dlopen } from '../runtime.js'
import { resolveBindingLibraryPathSync } from '../paths.js'

export const libcLibraryPaths = {
  env: 'UNFFI_LIBC_PATH',
  candidates: ['libc.so.6'],
} as const

export const libcSchema = posixSchema

export async function openLibc(pathOverride?: string): Promise<InferLibrary<typeof libcSchema>> {
  return dlopen(
    resolveBindingLibraryPathSync(libcLibraryPaths, { platform: 'linux', pathOverride }),
    libcSchema,
  )
}
