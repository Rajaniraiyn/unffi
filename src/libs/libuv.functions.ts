import { moduleSymbols } from '../binding.js'
import { openLibuv } from './libuv.js'

export const {
  uv_version,
  uv_version_string,
  uv_hrtime,
  uv_uptime,
  uv_available_parallelism,
  uv_get_total_memory,
  uv_get_free_memory,
  uv_get_constrained_memory,
  uv_resident_set_memory,
  uv_os_getpid,
  uv_os_getppid,
  uv_cwd,
  uv_exepath,
  uv_os_gethostname,
  uv_os_homedir,
  uv_os_tmpdir,
} = moduleSymbols(await openLibuv())
