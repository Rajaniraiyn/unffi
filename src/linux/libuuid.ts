import type { InferLibrary, SymbolsSchema } from '../define.js'
import { dlopen } from '../runtime.js'
import { resolveBindingLibraryPathSync } from '../paths.js'
import { t } from '../types.js'

export const libuuidLibraryPaths = {
  env: 'UNFFI_LIBUUID_PATH',
  candidates: ['libuuid.so.1'],
} as const

// libuuid reads and writes 16 bytes per uuid_t. The unparse destinations
// must hold 36 ASCII characters and a trailing NUL.
export const libuuidSchema = {
  uuid_clear: { args: [t.bytes], returns: t.void },
  uuid_compare: { args: [t.bytes, t.bytes], returns: t.i32 },
  uuid_copy: { args: [t.bytes, t.bytes], returns: t.void },
  uuid_generate: { args: [t.bytes], returns: t.void },
  uuid_generate_random: { args: [t.bytes], returns: t.void },
  uuid_is_null: { args: [t.bytes], returns: t.i32 },
  uuid_parse: { args: [t.cstring, t.bytes], returns: t.i32 },
  uuid_type: { args: [t.bytes], returns: t.i32 },
  uuid_unparse: { args: [t.bytes, t.bytes], returns: t.void },
  uuid_unparse_lower: { args: [t.bytes, t.bytes], returns: t.void },
  uuid_unparse_upper: { args: [t.bytes, t.bytes], returns: t.void },
  uuid_variant: { args: [t.bytes], returns: t.i32 },
} as const satisfies SymbolsSchema

export async function openLibuuid(pathOverride?: string): Promise<InferLibrary<typeof libuuidSchema>> {
  return dlopen(
    resolveBindingLibraryPathSync(libuuidLibraryPaths, { platform: 'linux', pathOverride }),
    libuuidSchema,
  )
}
