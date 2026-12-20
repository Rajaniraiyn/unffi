import type { InferLibrary, SymbolsSchema } from '../define.js'
import { dlopen } from '../runtime.js'
import { resolveBindingLibraryPathSync } from '../paths.js'
import { t, type CType, type Ptr } from '../types.js'

export const coreFoundationLibraryPaths = {
  env: 'UNFFI_COREFOUNDATION_PATH',
  candidates: ['/System/Library/Frameworks/CoreFoundation.framework/CoreFoundation'],
} as const

export const coreFoundationSchema = {
  CFAbsoluteTimeGetCurrent: { args: [], returns: t.f64 },
  CFStringGetTypeID: { args: [], returns: t.usize },
  CFRelease: { args: [t.pointer as CType<Ptr>], returns: t.void },
  CFArrayGetTypeID: { args: [], returns: t.usize },
  CFBooleanGetTypeID: { args: [], returns: t.usize },
  CFDataGetTypeID: { args: [], returns: t.usize },
  CFDateGetTypeID: { args: [], returns: t.usize },
  CFDictionaryGetTypeID: { args: [], returns: t.usize },
  CFNumberGetTypeID: { args: [], returns: t.usize },
  CFSetGetTypeID: { args: [], returns: t.usize },
  CFURLGetTypeID: { args: [], returns: t.usize },
} as const satisfies SymbolsSchema

export async function openCoreFoundation(
  pathOverride?: string,
): Promise<InferLibrary<typeof coreFoundationSchema>> {
  return dlopen(
    resolveBindingLibraryPathSync(coreFoundationLibraryPaths, { platform: 'darwin', pathOverride }),
    coreFoundationSchema,
  )
}
