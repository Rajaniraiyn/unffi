---
name: unffi
description: Create, review or debug typed UnFFI bindings for C ABI libraries in Bun, Deno and Node.js, or scalar WebAssembly exports. Use when the project uses unffi or the user asks for it, including header generation and system library access.
---

# UnFFI

Identify the installed version, runtime, OS and architecture. Check the package exports and declarations before using a helper from the latest docs. A TypeScript schema describes the ABI the caller expects. It cannot verify the binary.

## Choose a binding

- For a system library, look up the exact function and platform in the [binding catalog](https://unffi.rajaniraiyn.dev/bindings.json). Use named imports such as `import { hypot } from 'unffi/system/linux/libm'`. For scoped disposal use `openLibm` from `unffi/linux/libm`. Both bind the full schema. For a library missing optional exports, use `pickSymbols` with `dlopen`.
- For a project library, read its public header and build flags. Check the exported C name, calling convention, integer widths, pointer depth and ownership. Request a missing prototype before calling an unknown function. For C++ classes or variadic functions, prefer a fixed-signature C wrapper.
- For libuv, Zstandard, LZ4 or Brotli, check that the matching native library is installed. Import functions from `unffi/libs/<name>` or get a scoped opener and schema from `unffi/libs/<name>/binding`. Use the actual view length as the buffer capacity and check the library's error result before reading output.
- For direct imports like `import { add } from './math.h' with { type: 'ffi' }`, check for the TypeScript 7.1 content mapper and a separate loader (`bun --preload unffi/register`, Node 26 with `--import unffi/register`, or a build plugin). Call `add` directly. Set `compile: true` only in the build plugin or place a same-name shared library beside the source. For Rust and Zig import a matching C header beside the source.
- For many declarations, use [header generation](https://unffi.rajaniraiyn.dev/llms.mdx/docs/binding-generation/content.md) at build time. Review diagnostics and generated types against the target headers. Keep `unffi/unplugin` out of application imports.
- For WebAssembly, use `bindWasm(instance.exports, schema)` and `t` from `unffi/wasm`. Use fixed-width scalars, booleans and void returns. Define an explicit linear-memory protocol outside this helper for strings or pointers.

## Match the signature

For a Linux system library exporting `double hypot(double x, double y)`, this example opens just one symbol.

```ts
import { dlopen } from 'unffi'
import { pickSymbols } from 'unffi/types'
import { libmSchema } from 'unffi/linux/libm'

await using math = await dlopen('libm.so.6', pickSymbols(libmSchema, 'hypot'))
console.log(math.symbols.hypot(3, 4)) // 5
```

Keep reusable schemas in `defineSchema` from `unffi/types`. Import runtime extensions from `unffi`. Check these details when translating a prototype.

- Use `bigint` for `t.i64` and `t.u64`. Use `t.usize` and `t.isize` on 64-bit targets. A Windows C `long` is still 32 bits.
- Use `t.cstring` for NUL-terminated UTF-8 input. For writable memory use a caller-owned view such as `t.bytes` or `t.utf16`. Include any required terminator and distinguish byte counts from element counts. Keep an owned return pointer until it can be freed by the matching library.
- Reuse the same `t.fn` signature and callback object across registrations. Stop native callbacks before closing. Keep retained buffers and handles alive until native code releases them.
- Await outstanding calls before reusing buffers or closing the library. `async: true` returns a promise. Bun and native Node calls can still block the caller.

## Verify the result

Run the project's type checks and a small known-answer call on the target runtime. Use a separate process for a new ABI smoke test because an incorrect signature can crash the process. Check a boundary value or documented error case. Report untested platforms.

If opening fails, distinguish path resolution, architecture, missing exports and permissions. Deno requires FFI permission and may need scoped read or environment access. Node needs Koffi when native FFI is unavailable or the schema uses Koffi extensions. Check whether optional packages were omitted.

Use the [documentation index](https://unffi.rajaniraiyn.dev/llms.txt) to find individual guides.
