import { moduleSymbols } from '../binding.js'
import { openSQLite3 } from './sqlite3.js'

export const {
  sqlite3_libversion,
  sqlite3_sourceid,
  sqlite3_libversion_number,
  sqlite3_threadsafe,
  sqlite3_complete,
  sqlite3_stricmp,
  sqlite3_strnicmp,
  sqlite3_errstr,
  sqlite3_memory_used,
} = moduleSymbols(await openSQLite3())
