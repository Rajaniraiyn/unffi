import type { InferLibrary, SymbolsSchema } from './define.js'

// Keep the native callables themselves. Ownership belongs to the handle,
// so synchronous symbols need no per-call wrapper or disposable allocation.
export function library<S extends SymbolsSchema>(
  symbols: Record<string, (...args: never[]) => unknown>,
  release: (() => void) | undefined,
): InferLibrary<S> {
  function dispose() {
    const cleanup = release
    release = undefined
    cleanup?.()
  }
  return {
    symbols: symbols as InferLibrary<S>['symbols'],
    [Symbol.dispose]: dispose,
    async [Symbol.asyncDispose]() {
      dispose()
    },
  }
}
