import { observeDisposal } from './library.js'

interface Entry {
  readonly label: string
  readonly ref: WeakRef<object>
}

/** Track newly opened handles without keeping the handles or their symbols alive. */
export function createLibraryTracker(report: (label: string) => void) {
  const live = new Set<Entry>()
  const registry = new FinalizationRegistry<Entry>((entry) => {
    if (live.delete(entry)) report(entry.label)
  })

  return {
    track<L extends Disposable & AsyncDisposable & { readonly symbols: object }>(
      handle: L,
      label: string,
    ): L {
      // Extracting a disposer is enough to keep ownership of a library.
      const dispose = handle[Symbol.dispose]
      const entry = { label: String(label), ref: new WeakRef(dispose) }
      observeDisposal(dispose, () => {
        registry.unregister(entry)
        live.delete(entry)
      })
      registry.register(dispose, entry, entry)
      live.add(entry)
      return handle
    },
    pending(): string[] {
      const labels: string[] = []
      for (const entry of live) {
        if (entry.ref.deref()) labels.push(entry.label)
      }
      return labels
    },
  }
}
