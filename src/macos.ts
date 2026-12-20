import { libSystemSchema } from './macos/libSystem.js'
import { coreFoundationSchema } from './macos/CoreFoundation.js'
import type { InferLibrary } from './define.js'
import { dlopen } from './runtime.js'
import { resolveLibraryPathSync } from './paths.js'

interface MacOSLibraryPathSet {
  readonly env: string
  readonly candidates: readonly string[]
}

export const macosLibraryPaths = {
  libSystem: {
    env: 'UNFFI_LIBSYSTEM_PATH',
    candidates: ['/usr/lib/libSystem.B.dylib', 'libSystem.B.dylib'],
  },
  coreFoundation: {
    env: 'UNFFI_COREFOUNDATION_PATH',
    candidates: ['/System/Library/Frameworks/CoreFoundation.framework/CoreFoundation'],
  },
} as const satisfies Record<string, MacOSLibraryPathSet>

export const macosLibSystemSchema = libSystemSchema

export const macosCoreFoundationSchema = coreFoundationSchema

export async function openLibSystem(
  pathOverride?: string,
): Promise<InferLibrary<typeof macosLibSystemSchema>> {
  return dlopen(resolveMacOSLibraryPath(macosLibraryPaths.libSystem, pathOverride), macosLibSystemSchema)
}

export async function openCoreFoundation(
  pathOverride?: string,
): Promise<InferLibrary<typeof macosCoreFoundationSchema>> {
  return dlopen(
    resolveMacOSLibraryPath(macosLibraryPaths.coreFoundation, pathOverride),
    macosCoreFoundationSchema,
  )
}

function resolveMacOSLibraryPath(paths: MacOSLibraryPathSet, pathOverride?: string): string {
  if (pathOverride) return resolveMacOSInput(pathOverride)

  const envOverride = process.env[paths.env]
  if (envOverride) return resolveMacOSInput(envOverride)

  return resolveMacOSCandidates(paths.candidates)
}

function resolveMacOSCandidates(candidates: readonly string[]): string {
  let lastError: unknown

  for (const candidate of candidates) {
    try {
      return resolveMacOSInput(candidate)
    } catch (error) {
      lastError = error
    }
  }

  throw lastError
}

function resolveMacOSInput(input: string): string {
  try {
    return resolveLibraryPathSync(input, { platform: 'darwin' })
  } catch {
    // macOS system libraries may be present only in the dyld shared cache.
    return input
  }
}

export * from './macos/zlib.js'
export * from './macos/sqlite3.js'
export * from './macos/Security.js'
export * from './macos/SystemConfiguration.js'
export * from './macos/Accelerate.js'
