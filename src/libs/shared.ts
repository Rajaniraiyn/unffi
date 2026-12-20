import type { InferLibrary, SymbolsSchema } from '../define.js'
import { resolveBindingLibraryPathSync, type BindingLibraryPaths } from '../paths.js'
import { dlopen } from '../runtime.js'

// Match the ABI major on Unix. Explicit file paths cover custom builds
// and Windows distributions that add a lib prefix or a version suffix.
export function libraryPaths(name: string, major: number): BindingLibraryPaths {
  const platform = typeof process === 'undefined' ? undefined : process.platform
  const file =
    platform === 'win32'
      ? name + '.dll'
      : platform === 'darwin'
        ? `lib${name}.${major}.dylib`
        : `lib${name}.so.${major}`
  return { env: `UNFFI_${name.toUpperCase()}_PATH`, candidates: [file] }
}

export function opener<S extends SymbolsSchema>(schema: S, paths: BindingLibraryPaths) {
  return async (pathOverride?: string): Promise<InferLibrary<S>> =>
    dlopen(resolveBindingLibraryPathSync(paths, { pathOverride }), schema)
}
