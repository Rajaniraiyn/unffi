import type { CType } from '../ctype.js'

type UserCallback = (...args: unknown[]) => unknown

// C may retain a callback after the call returns. Keep every registration
// alive until close, reusing it only for the same signature token and function.
export class CallbackRegistry<Handle> {
  private handles?: Map<CType<unknown>, Map<UserCallback, Handle>>
  private closed = false

  forType(type: CType<unknown>) {
    if (this.closed) throw new Error('[unffi] Library is closed')
    this.handles ??= new Map()
    let callbacks = this.handles.get(type)
    if (!callbacks) {
      callbacks = new Map()
      this.handles.set(type, callbacks)
    }
    return callbacks
  }

  close(release: (handle: Handle) => void) {
    this.closed = true
    if (!this.handles) return
    let errors: unknown[] | undefined
    for (const callbacks of this.handles.values()) {
      for (const handle of callbacks.values()) {
        try {
          release(handle)
        } catch (error) {
          errors ??= []
          errors.push(error)
        }
      }
      callbacks.clear()
    }
    this.handles.clear()
    if (errors?.length === 1) throw errors[0]
    if (errors) throw new AggregateError(errors, 'Failed to release native callbacks')
  }
}

// Most signatures require no conversions. Only allocate storage for matches.
export const noArguments: readonly number[] = []
export function indicesOf(types: readonly CType<unknown>[], kind: 'function' | 'cstring'): readonly number[] {
  let indices: number[] | undefined
  for (let i = 0; i < types.length; i++) {
    if (types[i]!.kind === kind) (indices ??= []).push(i)
  }
  return indices ?? noArguments
}
