import { defineSchema, t } from '../types.js'
import { libraryPaths, opener } from './shared.js'

export const libuvLibraryPaths = { ...libraryPaths('uv', 1), env: 'UNFFI_LIBUV_PATH' } as const

// These synchronous utilities need no loop, handles or callbacks.
// For path and hostname queries, size[0] starts at the capacity in bytes.
const stringOutput = [t.bytes, t.view<BigUint64Array>()] as const
export const libuvSchema = defineSchema({
  uv_version: { args: [], returns: t.u32 },
  uv_version_string: { args: [], returns: t.cstring },
  uv_hrtime: { args: [], returns: t.u64 },
  uv_uptime: { args: [t.view<Float64Array>()], returns: t.i32 },
  uv_available_parallelism: { args: [], returns: t.u32 },
  uv_get_total_memory: { args: [], returns: t.u64 },
  uv_get_free_memory: { args: [], returns: t.u64 },
  uv_get_constrained_memory: { args: [], returns: t.u64 },
  uv_resident_set_memory: { args: [t.view<BigUint64Array>()], returns: t.i32 },
  uv_os_getpid: { args: [], returns: t.i32 },
  uv_os_getppid: { args: [], returns: t.i32 },
  uv_cwd: { args: stringOutput, returns: t.i32 },
  uv_exepath: { args: stringOutput, returns: t.i32 },
  uv_os_gethostname: { args: stringOutput, returns: t.i32 },
  uv_os_homedir: { args: stringOutput, returns: t.i32 },
  uv_os_tmpdir: { args: stringOutput, returns: t.i32 },
})

export const openLibuv = opener(libuvSchema, libuvLibraryPaths)
