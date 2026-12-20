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
import { ZSTD_compressBound } from 'unffi/libs/zstd'
import { BrotliDecoderDecompress } from 'unffi/libs/brotlidec'
import { uv_uptime } from 'unffi/libs/libuv'
const size:bigint=ZSTD_compressBound(1n)
// @ts-expect-error Requires a 64-bit length.
ZSTD_compressBound(1)
// @ts-expect-error The output length is an unsigned size_t pointer.
BrotliDecoderDecompress(0n,new Uint8Array(),new Uint32Array(1),new Uint8Array())
// @ts-expect-error The output parameter points to a double.
uv_uptime(new Float32Array(1))
const typed = dlopen('math', {sum:{args:[t.view(Int32Array)],returns:t.i32}})
typed.symbols.sum(new Int32Array(1))
// @ts-expect-error A constructor narrows the argument even without an explicit generic.
typed.symbols.sum(new Float32Array(1))
const lib = dlopen('math', { square: { args: [t.i32], returns: t.i32 } })
import { hypot } from "unffi/system/linux/libm"
const norm: number = hypot(3,4)
// @ts-expect-error The shared binding retains its numeric arguments.
hypot("3",4)
import { GetUserNameA } from 'unffi/system/windows/advapi32'
GetUserNameA(new Uint8Array(257), new Uint32Array([257]))
// @ts-expect-error The output length is a DWORD pointer.
GetUserNameA(new Uint8Array(257), new Uint8Array(1))
// @ts-expect-error The ANSI output uses byte elements.
GetUserNameA(new Uint16Array(257), new Uint32Array([257]))
import { CFRelease } from 'unffi/system/macos/CoreFoundation'
import { SCDynamicStoreCopyProxies } from 'unffi/system/macos/SystemConfiguration'
const owned = SCDynamicStoreCopyProxies()
// @ts-expect-error CFRelease requires a non-null object.
CFRelease(owned)
if (owned !== null) CFRelease(owned)
import { dlerror } from 'unffi/system/linux/libdl'
// @ts-expect-error The loader may have no pending error.
const message: string = dlerror()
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
