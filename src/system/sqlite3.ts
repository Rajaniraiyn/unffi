import type { SymbolsSchema } from '../define.js'
import { t } from '../types.js'

export const sqlite3Schema = {
  sqlite3_libversion: { args: [], returns: t.cstring },
  sqlite3_sourceid: { args: [], returns: t.cstring },
  sqlite3_libversion_number: { args: [], returns: t.i32 },
  sqlite3_threadsafe: { args: [], returns: t.i32 },
  sqlite3_complete: { args: [t.cstring], returns: t.i32 },
  sqlite3_stricmp: { args: [t.cstring, t.cstring], returns: t.i32 },
  sqlite3_strnicmp: { args: [t.cstring, t.cstring, t.i32], returns: t.i32 },
  sqlite3_errstr: { args: [t.i32], returns: t.cstring },
  sqlite3_memory_used: { args: [], returns: t.i64 },
} as const satisfies SymbolsSchema
