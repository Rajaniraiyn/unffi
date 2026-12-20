import type { InferLibrary, SymbolsSchema } from '../define.js'
import { dlopen } from '../runtime.js'
import { resolveBindingLibraryPathSync } from '../paths.js'
import { t } from '../types.js'

export const accelerateLibraryPaths = {
  env: 'UNFFI_ACCELERATE_PATH',
  candidates: ['/System/Library/Frameworks/Accelerate.framework/Accelerate'],
} as const

// The unsuffixed CBLAS entry points use 32-bit counts and element strides.
const single = t.view<Float32Array>()
const double = t.view<Float64Array>()

export const accelerateSchema = {
  cblas_sdot: { args: [t.i32, single, t.i32, single, t.i32], returns: t.f32 },
  cblas_ddot: { args: [t.i32, double, t.i32, double, t.i32], returns: t.f64 },
  cblas_sasum: { args: [t.i32, single, t.i32], returns: t.f32 },
  cblas_dasum: { args: [t.i32, double, t.i32], returns: t.f64 },
  cblas_snrm2: { args: [t.i32, single, t.i32], returns: t.f32 },
  cblas_dnrm2: { args: [t.i32, double, t.i32], returns: t.f64 },
} as const satisfies SymbolsSchema

export async function openAccelerate(pathOverride?: string): Promise<InferLibrary<typeof accelerateSchema>> {
  return dlopen(
    resolveBindingLibraryPathSync(accelerateLibraryPaths, { platform: 'darwin', pathOverride }),
    accelerateSchema,
  )
}
