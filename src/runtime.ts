import type { InferLibrary, SymbolsSchema } from './define.js'

// Resolve the package's runtime condition only when opening a system library.
// Schema inspection needs neither a native adapter nor permission to load one.
export async function dlopen<const S extends SymbolsSchema>(
  path: string,
  schema: S,
): Promise<InferLibrary<S>> {
  const runtime = await import('unffi')
  return runtime.dlopen(path, schema)
}
