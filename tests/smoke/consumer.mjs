import { execFileSync } from 'node:child_process'
import { cpSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

// Keep the library's optional dependencies and ambient types out of resolution.
const cwd = mkdtempSync(join(tmpdir(), 'unffi-consumer-'))
try {
  const lib = join(cwd, 'node_modules/unffi')
  cpSync('dist', join(lib, 'dist'), { recursive: true })
  cpSync('package.json', join(lib, 'package.json'))
  writeFileSync(
    join(cwd, 'index.mts'),
    `import { dlopen, t } from 'unffi'
const lib = dlopen('math', { square: { args: [t.i32], returns: t.i32 } })
import { hypot } from "unffi/system/linux/libm"
const norm: number = hypot(3,4)
// @ts-expect-error The shared binding retains its numeric arguments.
hypot("3",4)
const result: number = lib.symbols.square(4)
// @ts-expect-error Argument types must survive an omitted optional dependency.
lib.symbols.square('4')
// @ts-expect-error Koffi extensions require the optional package.
t.koffi.raw
`,
  )
  execFileSync(
    process.execPath,
    [
      'check',
      'index.mts',
      '--strict',
      '--module=nodenext',
      '--moduleResolution=nodenext',
      '--target=esnext',
      '--skipLibCheck=false',
    ],
    { cwd, stdio: 'inherit' },
  )
} finally {
  rmSync(cwd, { recursive: true, force: true })
}
