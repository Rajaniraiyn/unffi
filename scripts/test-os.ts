import { execFileSync } from 'node:child_process'
import { join } from 'node:path'

const platform = process.platform === 'win32' ? 'windows' : process.platform === 'darwin' ? 'macos' : 'linux'
function library(tool: string, file: string) {
  const prefix = execFileSync('mise', ['where', 'conda:' + tool], { encoding: 'utf8' }).trim()
  return join(prefix, 'lib', file)
}

if (platform === 'linux') {
  process.env.UNFFI_LIBUUID_PATH ||= library('libuuid', 'libuuid.so.1')
  process.env.UNFFI_ZLIB_PATH ||= library('libzlib', 'libz.so.1')
  process.env.UNFFI_SQLITE3_PATH ||= library('libsqlite', 'libsqlite3.so.0')
}

const options = { stdio: 'inherit' } as const
execFileSync('bun', ['test', `tests/${platform}.test.ts`, `tests/${platform}-generated.test.ts`], options)
const args = ['tests/smoke/os-bindings.mjs', platform]
execFileSync('bun', args, options)
execFileSync('node', args, options)
execFileSync('deno', ['run', '--allow-ffi', '--allow-env', '--allow-read', ...args], options)
