import type { InferLibrary, SymbolsSchema } from './define.js'

// Keep the native callables themselves. Ownership belongs to the handle,
// so synchronous symbols need no per-call wrapper or disposable allocation.
export function library<S extends SymbolsSchema>(
  symbols: Record<string, (...args: never[]) => unknown>,
  release: (() => void) | undefined,
): InferLibrary<S> {
  function close() {
    const dispose = release
    release = undefined
    dispose?.()
  }
  return {
    symbols: symbols as InferLibrary<S>['symbols'],
    close,
    [Symbol.dispose]: close,
    async [Symbol.asyncDispose]() {
      close()
    },
  }
}
