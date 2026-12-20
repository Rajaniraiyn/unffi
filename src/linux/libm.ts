import { t } from '../types.js'
import type { InferLibrary, SymbolsSchema } from '../define.js'
import { dlopen } from '../runtime.js'
import { resolveBindingLibraryPathSync } from '../paths.js'

export const libmLibraryPaths = {
  env: 'UNFFI_LIBM_PATH',
  candidates: ['libm.so.6'],
} as const

export const libmSchema = {
  cos: { args: [t.f64], returns: t.f64 },
  sin: { args: [t.f64], returns: t.f64 },
  tan: { args: [t.f64], returns: t.f64 },
  acos: { args: [t.f64], returns: t.f64 },
  asin: { args: [t.f64], returns: t.f64 },
  atan: { args: [t.f64], returns: t.f64 },
  cosh: { args: [t.f64], returns: t.f64 },
  sinh: { args: [t.f64], returns: t.f64 },
  tanh: { args: [t.f64], returns: t.f64 },
  sqrt: { args: [t.f64], returns: t.f64 },
  cbrt: { args: [t.f64], returns: t.f64 },
  fabs: { args: [t.f64], returns: t.f64 },
  ceil: { args: [t.f64], returns: t.f64 },
  floor: { args: [t.f64], returns: t.f64 },
  trunc: { args: [t.f64], returns: t.f64 },
  round: { args: [t.f64], returns: t.f64 },
  exp: { args: [t.f64], returns: t.f64 },
  exp2: { args: [t.f64], returns: t.f64 },
  expm1: { args: [t.f64], returns: t.f64 },
  log: { args: [t.f64], returns: t.f64 },
  log2: { args: [t.f64], returns: t.f64 },
  log10: { args: [t.f64], returns: t.f64 },
  log1p: { args: [t.f64], returns: t.f64 },
  erf: { args: [t.f64], returns: t.f64 },
  erfc: { args: [t.f64], returns: t.f64 },
  pow: { args: [t.f64, t.f64], returns: t.f64 },
  atan2: { args: [t.f64, t.f64], returns: t.f64 },
  hypot: { args: [t.f64, t.f64], returns: t.f64 },
  fmod: { args: [t.f64, t.f64], returns: t.f64 },
  remainder: { args: [t.f64, t.f64], returns: t.f64 },
  fmin: { args: [t.f64, t.f64], returns: t.f64 },
  fmax: { args: [t.f64, t.f64], returns: t.f64 },
  copysign: { args: [t.f64, t.f64], returns: t.f64 },
  nextafter: { args: [t.f64, t.f64], returns: t.f64 },
  fma: { args: [t.f64, t.f64, t.f64], returns: t.f64 },
  ldexp: { args: [t.f64, t.i32], returns: t.f64 },
  sqrtf: { args: [t.f32], returns: t.f32 },
  sinf: { args: [t.f32], returns: t.f32 },
  cosf: { args: [t.f32], returns: t.f32 },
  fabsf: { args: [t.f32], returns: t.f32 },
  powf: { args: [t.f32, t.f32], returns: t.f32 },
} as const satisfies SymbolsSchema

export async function openLibm(pathOverride?: string): Promise<InferLibrary<typeof libmSchema>> {
  return dlopen(
    resolveBindingLibraryPathSync(libmLibraryPaths, { platform: 'linux', pathOverride }),
    libmSchema,
  )
}
