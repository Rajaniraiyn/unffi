import type { CoreT, CType, CTypeKind, Ptr, CCallback } from './ctype.js'
import { c, scalars } from './scalars.js'

// All supported system bindings use a 64-bit ABI. Fail at signature
// translation on 32-bit hosts instead of passing an incorrectly sized value.
function word(kind: 'i64' | 'u64'): CType<bigint> {
  if (
    typeof process === 'undefined' ||
    !['ia32', 'arm', 'mips', 'mipsel', 'ppc', 's390'].includes(process.arch)
  ) {
    return { kind, nativeWidth: true } as unknown as CType<bigint>
  }
  return {
    nativeWidth: true,
    get kind(): CTypeKind {
      throw new Error('[unffi] isize and usize require a 64-bit ABI')
    },
  } as unknown as CType<bigint>
}

// Type-only views share a single token. A constructor also identifies the layout to tooling.
const buffer = c<ArrayBufferView>('buffer')

export const t: CoreT = {
  isize: word('i64'),
  usize: word('u64'),
  bytes: c<Uint8Array>('buffer'),
  utf16: c<Uint16Array>('buffer'),
  view<View extends ArrayBufferView>(type?: { readonly prototype: View; readonly name: string }) {
    if (type) return { kind: 'buffer', viewName: type.name } as CType<View>
    return buffer as CType<View>
  },
  ...scalars,
  cstring: c<string>('cstring'),
  pointer: c<Ptr | null>('pointer'),
  buffer,
  fn<const Args extends readonly CType<unknown>[], const Ret extends CType<unknown>>(
    args: Args,
    returns: Ret,
  ): CCallback<Args, Ret> {
    return { kind: 'function', argTypes: args, returnType: returns } as unknown as CCallback<Args, Ret>
  },
}
