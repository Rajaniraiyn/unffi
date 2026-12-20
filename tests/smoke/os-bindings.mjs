import assert from 'node:assert/strict'
import process from 'node:process'

globalThis.process ??= process

const target = process.argv[2]

if (!['linux', 'macos', 'windows'].includes(target)) {
  throw new Error('Usage: os-bindings.mjs <linux|macos|windows>')
}

if (target === 'linux') {
  assert.equal(process.platform, 'linux')
  const { hypot } = await import('unffi/system/linux/libm')
  assert.equal(hypot(3, 4), 5)

  const { linuxLibraryPaths, openLibc, openLibm } = await import('../../dist/linux.js')

  const libc = await openLibc()
  try {
    assert.equal(libc.symbols.getpid(), process.pid)
    assert.equal(libc.symbols.strlen('unffi'), 5n)
    assert.equal(libc.symbols.strcmp('unffi', 'unffi'), 0)
    assert.ok(libc.symbols.strcmp('abc', 'abd') < 0)
    assert.ok(libc.symbols.strcmp('abd', 'abc') > 0)
  } finally {
    await libc[Symbol.asyncDispose]()
  }

  const libm = await openLibm()
  try {
    assert.equal(libm.symbols.sqrt(81), 9)
    assert.equal(libm.symbols.cos(0), 1)
  } finally {
    await libm[Symbol.asyncDispose]()
  }

  const original = process.env.UNFFI_LIBC_PATH
  process.env.UNFFI_LIBC_PATH = linuxLibraryPaths.libc.bare
  try {
    const overrideLibc = await openLibc()
    try {
      assert.equal(overrideLibc.symbols.getpid(), process.pid)
    } finally {
      await overrideLibc[Symbol.asyncDispose]()
    }
  } finally {
    restoreEnv('UNFFI_LIBC_PATH', original)
  }
}

if (target === 'macos') {
  assert.equal(process.platform, 'darwin')
  const { strlen } = await import('unffi/system/macos/libSystem')
  assert.equal(strlen('hello'), 5n)

  const { macosLibraryPaths, openCoreFoundation, openLibSystem } = await import('../../dist/macos.js')

  const libSystem = await openLibSystem()
  try {
    assert.equal(libSystem.symbols.getpid(), process.pid)
    assert.equal(libSystem.symbols.strlen('unffi'), 5n)
    assert.equal(libSystem.symbols.strcmp('unffi', 'unffi'), 0)
    assert.ok(libSystem.symbols.strcmp('abc', 'abd') < 0)
    assert.ok(libSystem.symbols.strcmp('abd', 'abc') > 0)
    assert.equal(libSystem.symbols.atoi('42'), 42)
  } finally {
    await libSystem[Symbol.asyncDispose]()
  }

  const coreFoundation = await openCoreFoundation()
  try {
    const now = coreFoundation.symbols.CFAbsoluteTimeGetCurrent()
    assert.equal(Number.isFinite(now), true)
    assert.ok(now > 0)
    assert.notEqual(coreFoundation.symbols.CFStringGetTypeID(), 0n)
  } finally {
    await coreFoundation[Symbol.asyncDispose]()
  }

  const original = process.env.UNFFI_LIBSYSTEM_PATH
  process.env.UNFFI_LIBSYSTEM_PATH = macosLibraryPaths.libSystem.candidates[0]
  try {
    const overrideLibSystem = await openLibSystem()
    try {
      assert.equal(overrideLibSystem.symbols.getpid(), process.pid)
    } finally {
      await overrideLibSystem[Symbol.asyncDispose]()
    }
  } finally {
    restoreEnv('UNFFI_LIBSYSTEM_PATH', original)
  }
}

if (target === 'windows') {
  assert.equal(process.platform, 'win32')
  const { lstrlenA } = await import('unffi/system/windows/kernel32')
  assert.equal(lstrlenA('hello'), 5)

  const { openKernel32, openWinmm, windowsLibraryPaths } = await import('../../dist/windows.js')

  const winmm = await openWinmm()
  try {
    assert.ok(winmm.symbols.timeGetTime() >= 0)
  } finally {
    winmm[Symbol.dispose]()
  }
  const kernel32 = await openKernel32()
  try {
    if (typeof process.pid === 'number') {
      assert.equal(kernel32.symbols.GetCurrentProcessId(), process.pid)
    }
    assert.ok(kernel32.symbols.GetCurrentThreadId() > 0)
    assert.ok(kernel32.symbols.GetTickCount64() > 0n)
    assert.equal(kernel32.symbols.lstrlenA('hello'), 5)
    assert.equal(kernel32.symbols.lstrlenW(new Uint16Array([0x03a9, 0])), 1)
    const frequency = new BigInt64Array(1)
    assert.ok(kernel32.symbols.QueryPerformanceFrequency(frequency))
    assert.ok(frequency[0] > 0n)
  } finally {
    await kernel32[Symbol.asyncDispose]()
  }

  const original = process.env.UNFFI_KERNEL32_PATH
  process.env.UNFFI_KERNEL32_PATH = windowsLibraryPaths.kernel32.candidates[0]
  try {
    const overrideKernel32 = await openKernel32()
    try {
      assert.equal(overrideKernel32.symbols.GetCurrentProcessId(), process.pid)
    } finally {
      await overrideKernel32[Symbol.asyncDispose]()
    }
  } finally {
    restoreEnv('UNFFI_KERNEL32_PATH', original)
  }
}

function restoreEnv(name, value) {
  if (value === undefined) {
    delete process.env[name]
  } else {
    process.env[name] = value
  }
}

if (target === 'linux' || target === 'macos') {
  const platform = await import(`../../dist/${target}.js`)
  const zlib = await platform.openZlib()
  try {
    const z = zlib.symbols
    const bytes = new TextEncoder().encode('123456789')
    assert.equal(z.crc32(0n, bytes, bytes.length), 0xcbf43926n)
    const inputSize = BigInt(bytes.length)
    const size = new BigUint64Array([z.compressBound(inputSize)])
    const compressed = new Uint8Array(Number(size[0]))
    assert.equal(z.compress2(compressed, size, bytes, inputSize, 6), 0)
    const output = new Uint8Array(bytes.length)
    const outputSize = new BigUint64Array([inputSize])
    assert.equal(z.uncompress(output, outputSize, compressed, size[0]), 0)
    assert.equal(outputSize[0], inputSize)
    assert.deepEqual(output, bytes)
  } finally {
    zlib[Symbol.dispose]()
  }

  const sqlite = await platform.openSQLite3()
  try {
    assert.match(sqlite.symbols.sqlite3_libversion(), /^3\./)
    assert.equal(sqlite.symbols.sqlite3_complete('SELECT 1;'), 1)
    assert.equal(sqlite.symbols.sqlite3_complete('SELECT'), 0)
    assert.equal(sqlite.symbols.sqlite3_stricmp('Foo', 'foo'), 0)
    assert.equal(typeof sqlite.symbols.sqlite3_memory_used(), 'bigint')
  } finally {
    sqlite[Symbol.dispose]()
  }
}
await import('./system-extra.mjs')
console.log(`OK ${target}`)
