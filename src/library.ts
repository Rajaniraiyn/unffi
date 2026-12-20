import type { InferLibrary, SymbolsSchema } from './define.js'

// Each handle has a unique disposer. No registry is allocated on ordinary opens.
let observers: WeakMap<Disposable[typeof Symbol.dispose], () => void> | undefined

export function observeDisposal(dispose: Disposable[typeof Symbol.dispose], unregister: () => void) {
  observers ??= new WeakMap()
  if (observers.has(dispose)) throw new Error('[unffi] Library already tracked')
  observers.set(dispose, unregister)
}

// Keep the native callables themselves. Ownership belongs to the handle,
// so synchronous symbols need no per-call wrapper or disposable allocation.
export function library<S extends SymbolsSchema>(
  symbols: Record<string, (...args: never[]) => unknown>,
  release: (() => void) | undefined,
): InferLibrary<S> {
  function dispose() {
    const cleanup = release
    release = undefined
    if (observers) {
      const unregister = observers.get(dispose)
      if (unregister) {
        observers.delete(dispose)
        unregister()
      }
    }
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
