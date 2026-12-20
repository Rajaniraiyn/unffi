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
    for (const callbacks of this.handles.values()) {
      for (const handle of callbacks.values()) release(handle)
    }
    this.handles.clear()
  }
}
