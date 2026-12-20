import { fileURLToPath } from 'node:url'
import type { SymbolsSchema } from './define.js'
import { resolveBindingLibraryPathSync, type BindingLibraryPaths, type LibraryPlatform } from './paths.js'

interface Origin {
  readonly file: string
  /** One line:column per declaration, decoded only on a failed lookup. */
  readonly positions: string
}

function report(error: unknown, schema: SymbolsSchema, source: Origin): never {
  if (error instanceof Error) {
    const name = /(?:symbol|function)[: ]+["']?([A-Za-z_]\w*)/i.exec(error.message)?.[1]
    if (name && Object.hasOwn(schema, name)) {
      const pos = source.positions.split(',')[Object.keys(schema).indexOf(name)]
      if (pos) throw new Error(`${source.file}:${pos}: ${error.message}`, { cause: error })
    }
  }
  throw error
}

/** Preserve the adapter's return type and its native symbol table. */
export function createOpener<S extends SymbolsSchema, R>(
  schema: S,
  load: (path: string, schema: S) => R,
  source: Origin,
) {
  return (path: string): R => {
    try {
      const result = load(path, schema)
      if (result instanceof Promise) return result.catch((error) => report(error, schema, source)) as R
      return result
    } catch (error) {
      report(error, schema, source)
    }
  }
}

export function createLibraryOpener<S extends SymbolsSchema, R>(
  schema: S,
  load: (path: string, schema: S) => R,
  source: Origin,
  paths: BindingLibraryPaths,
  platform?: LibraryPlatform,
) {
  const open = createOpener(schema, load, source)
  return async (pathOverride?: string) =>
    open(resolveBindingLibraryPathSync(paths, { ...(platform && { platform }), pathOverride }))
}

// A function can outlive its module namespace. Keep its owner reachable
// without wrapping calls or permanently rooting unloaded module graphs.
let owners: WeakMap<object, object> | undefined
export function moduleSymbols<S extends object>(owner: { readonly symbols: S }): S {
  owners ??= new WeakMap()
  for (const key in owner.symbols) {
    if (Object.hasOwn(owner.symbols, key)) owners.set(owner.symbols[key] as object, owner)
  }
  return owner.symbols
}

// Await the handle, never the symbol table. A native function named
// "then" would otherwise be invoked by Promise resolution.
export function openModule<S extends SymbolsSchema, R>(
  schema: S,
  load: (path: string, schema: S) => R,
  source: Origin,
  asset: string,
  base: string,
): R {
  const path = fileURLToPath(new URL(asset, base))
  return createOpener(schema, load, source)(path)
}
