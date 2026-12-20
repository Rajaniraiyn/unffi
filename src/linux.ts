import { libmSchema } from './linux/libm.js'
import { libcSchema } from './linux/libc.js'
import { statSync } from 'node:fs'
import type { InferLibrary } from './define.js'
import { dlopen } from './runtime.js'
import { resolveLibraryPathSync } from './paths.js'

interface LinuxLibraryPathSet {
  readonly env: string
  readonly bare: string
  readonly candidates: readonly string[]
  readonly systemDirs: readonly string[]
}

const ubuntuLibraryDirs = [
  '/lib/x86_64-linux-gnu',
  '/usr/lib/x86_64-linux-gnu',
  '/lib/aarch64-linux-gnu',
  '/usr/lib/aarch64-linux-gnu',
  '/lib/arm-linux-gnueabihf',
  '/usr/lib/arm-linux-gnueabihf',
  '/lib64',
  '/usr/lib64',
] as const

export const linuxLibraryPaths = {
  libc: linuxPathSet('UNFFI_LIBC_PATH', 'libc.so.6'),
  libm: linuxPathSet('UNFFI_LIBM_PATH', 'libm.so.6'),
} as const

export const linuxLibcSchema = libcSchema

export const linuxLibmSchema = libmSchema

export async function openLibc(pathOverride?: string): Promise<InferLibrary<typeof linuxLibcSchema>> {
  return dlopen(resolveLinuxLibraryPath(linuxLibraryPaths.libc, pathOverride), linuxLibcSchema)
}

export async function openLibm(pathOverride?: string): Promise<InferLibrary<typeof linuxLibmSchema>> {
  return dlopen(resolveLinuxLibraryPath(linuxLibraryPaths.libm, pathOverride), linuxLibmSchema)
}

function linuxPathSet(env: string, bare: string): LinuxLibraryPathSet {
  return {
    env,
    bare,
    candidates: [bare, ...ubuntuLibraryDirs.map((dir) => `${dir}/${bare}`)],
    systemDirs: ubuntuLibraryDirs,
  }
}

function resolveLinuxLibraryPath(paths: LinuxLibraryPathSet, pathOverride?: string): string {
  if (pathOverride) return resolveLinuxInput(pathOverride, paths)

  const envOverride = process.env[paths.env]
  if (envOverride) return resolveLinuxEnvOverride(envOverride, paths)

  return resolveLinuxInput(paths.bare, paths)
}

function resolveLinuxEnvOverride(value: string, paths: LinuxLibraryPathSet): string {
  const values = value.split(':').filter(Boolean)
  const searchDirs = values.filter(isDirectorySearchValue)
  const directValues = values.filter((item) => !isDirectorySearchValue(item))

  if (directValues.length > 0) {
    return resolveLinuxInput(directValues[0]!, paths)
  }

  return resolveLibraryPathSync(paths.bare, {
    platform: 'linux',
    searchDirs,
    systemDirs: paths.systemDirs,
  })
}

function resolveLinuxInput(input: string, paths: LinuxLibraryPathSet): string {
  return resolveLibraryPathSync(input, {
    platform: 'linux',
    systemDirs: paths.systemDirs,
  })
}

function isDirectorySearchValue(value: string): boolean {
  if (!value.includes('/')) return false
  if (/\.so(?:\.\d+)*$/.test(value)) return false

  try {
    return statSync(value).isDirectory()
  } catch {
    return false
  }
}

export * from './linux/zlib.js'
export * from './linux/sqlite3.js'
export * from './linux/libdl.js'
export * from './linux/pthread.js'
export * from './linux/unistd.js'
export * from './linux/libuuid.js'
