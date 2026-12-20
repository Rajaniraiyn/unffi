import type { InferLibrary } from '../define.js'
import { dlopen } from '../runtime.js'
import { resolveBindingLibraryPathSync } from '../paths.js'
import { sqlite3Schema } from '../system/sqlite3.js'

export { sqlite3Schema }

export const sqlite3LibraryPaths = {
  env: 'UNFFI_SQLITE3_PATH',
  candidates: ['/usr/lib/libsqlite3.dylib'],
} as const

export async function openSQLite3(pathOverride?: string): Promise<InferLibrary<typeof sqlite3Schema>> {
  return dlopen(
    resolveBindingLibraryPathSync(sqlite3LibraryPaths, { platform: 'darwin', pathOverride }),
    sqlite3Schema,
  )
}
