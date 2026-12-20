export function runtimeHint(kind: string, self: 'bun' | 'deno' | 'node'): string {
  if (self !== 'bun' && kind.startsWith('bun:'))
    return 'This is a Bun-specific type. Run with Bun. See https://bun.sh/docs/api/ffi'
  if (self !== 'deno' && kind.startsWith('deno:'))
    return 'This is a Deno-specific type. Run with Deno. See https://docs.deno.com/runtime/fundamentals/ffi/'
  if (self !== 'node' && kind.startsWith('node:')) return 'This is a Node.js-specific type. Run with Node.js.'
  if (self !== 'node' && kind.startsWith('koffi:'))
    return 'This is a koffi-specific type. Run with Node.js and install koffi. See https://koffi.dev'
  return 'Unknown type kind.'
}
