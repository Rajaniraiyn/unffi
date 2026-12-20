import { execFileSync } from 'node:child_process'
import { mkdirSync } from 'node:fs'
import { resolve } from 'node:path'

const flags =
  process.platform === 'win32'
    ? ['-shared']
    : process.platform === 'darwin'
      ? ['-dynamiclib', '-fPIC']
      : ['-shared', '-fPIC']
mkdirSync('.fixtures', { recursive: true })
const output = resolve(
  '.fixtures',
  'math.' + (process.platform === 'win32' ? 'dll' : process.platform === 'darwin' ? 'dylib' : 'so'),
)
execFileSync(process.env.CC || 'clang', [...flags, '-O2', '-o', output, 'tests/fixtures/math.c'], {
  stdio: 'inherit',
})
