# UnFFI

[![npm version](https://img.shields.io/npm/v/unffi?style=flat-square)](https://www.npmjs.com/package/unffi) [![license](https://img.shields.io/npm/l/unffi?style=flat-square)](./LICENSE) [![CI](https://img.shields.io/github/actions/workflow/status/rajaniraiyn/unffi/ci.yml?style=flat-square&label=CI)](https://github.com/rajaniraiyn/unffi/actions)

Call native libraries from Bun, Deno and Node.js with a typed schema.

## Install

```sh
npm install unffi
pnpm add unffi
yarn add unffi
bun add unffi
```

## Import native sources

Use `with { type: 'ffi' }` for local bindings. Install `unplugin` as a dev dependency for builds.

```ts
import { add } from './math.c' with { type: 'ffi' }

console.log(add(20, 22))
```

Pass `plugins: [bun({ compile: true })]` to `Bun.build` with `bun` from
`unffi/unplugin`. Bun standalone builds embed the host library. For Rust and
Zig, import a matching C header beside the implementation. See the
[build and editor guide](https://unffi.rajaniraiyn.dev/docs/binding-generation)
for TypeScript 7.1 content mappers and Bun, esbuild and Rollup examples.

For prebuilt code, place `math.so`, `math.dylib` or `math.dll` beside `math.c` and run `bun --preload unffi/register main.ts`
or `node --import unffi/register main.ts` on Node 26. Both loaders need Zig or Clang on PATH.
Set `ZIG` to use Zig explicitly. Its bundled Clang frontend also handles editor snapshots.
Manual schemas, system bindings and prebuilt bundles need neither compiler.

## System functions

```ts
import { hypot } from 'unffi/system/linux/libm'

console.log(hypot(3, 4)) // 5
```

The module opens one library on first import. For a custom path or scoped disposal, use `await using lib = await openLibm(path)` from `unffi/linux/libm`.

## Optional libraries

```ts
import { uv_available_parallelism } from 'unffi/libs/libuv'

console.log(uv_available_parallelism())
```

Install the matching shared library separately. See [libuv, Zstandard, LZ4 and Brotli](https://unffi.rajaniraiyn.dev/docs/native-libraries) for path overrides and examples.

## Manual schemas

```ts
import { dlopen, t } from 'unffi'

// Compile: cc -shared -o libgreeter.dylib greeter.c
// char* greet(const char* name);
// void on_greet(void (*cb)(const char*), const char* name);

await using lib = await dlopen('./libgreeter', {
  greet: {
    args: [t.cstring],
    returns: t.cstring,
  },
  on_greet: {
    args: [t.fn([t.cstring], t.void), t.cstring],
    returns: t.void,
  },
})

console.log(lib.symbols.greet('world'))
// → "Hello, world!"

lib.symbols.on_greet((msg) => console.log(msg), 'unffi')
// → "Hello, unffi!"
```

## Runtimes

| Runtime              | FFI backend                              | Notes                                                       |
| -------------------- | ---------------------------------------- | ----------------------------------------------------------- |
| Bun 1.5+             | `bun:ffi`                                | Native scalar, buffer and UTF-8 calls                       |
| Deno                 | `Deno.dlopen`                            | `usize`/`isize` platform types                              |
| Browsers and workers | `unffi/wasm`                             | Bind fixed-width scalar exports from a WebAssembly instance |
| Node.js              | Experimental `node:ffi` (26.3+) or Koffi | Koffi is an optional dependency                             |

## How it works

Package export conditions select the Bun, Deno or Node adapter. On Node 26.3 and later, unffi prefers [experimental native FFI](https://nodejs.org/api/ffi.html) when available. It loads Koffi on demand if native FFI is unavailable or the schema uses `t.koffi` types.

Reuse the same callback function and `t.fn` token to share a native registration within a library. Registrations stay alive until disposal. Stop native callers and await pending calls before closing the library.

Symbols marked `async: true` return promises. Bun and native Node calls can still block the calling thread. Deno and Koffi support offloading calls.

## Choosing an entry point

Use `unffi/types` to share schemas without loading a runtime adapter. Import
`dlopen` from `unffi` in the module that owns the library handle. For system
libraries, import the specific module you use, such as `unffi/linux/libm`.
A bundler targeting Node can then discard other runtimes and unrelated libraries.

For browser code use `unffi/wasm`. Keep `unffi/unplugin` in the build configuration.

## Reusable schemas

Use `defineSchema` to keep argument tuples intact and `pickSymbols` to load a subset. On 64-bit targets, `t.usize` and `t.isize` accept bigints. Use `t.bytes`, `t.utf16` or `t.view<Int32Array>()` to constrain buffer arguments. The caller is responsible for buffer sizes and terminators.

```ts
import { dlopen, pickSymbols } from 'unffi'
import { libmSchema } from 'unffi/linux/libm'

await using math = await dlopen('libm.so.6', pickSymbols(libmSchema, 'hypot', 'pow'))
console.log(math.symbols.hypot(3, 4)) // 5
```

## Dependency compatibility

Koffi is an optional dependency. Older Node releases and schemas using Koffi extensions need it at runtime. Node with native FFI can load ordinary schemas without it. The Node declarations expose `t.koffi` when Koffi is installed.

TypeScript (5.2 through 7) and Node declarations (18, 20, 22, 24 or 26) are optional peers for consumers. The repository uses Node 26 declarations to check the native FFI adapter. Bun builds JavaScript and declarations and runs the type checks.

## Runtime-specific types

Import `t` from `unffi` for runtime extensions. The `unffi/types` entry provides the shared core.

- `t.bun.i64_fast` returns an i64 as `number` instead of `bigint` when Bun can fit it safely
- `t.deno.usize` / `t.deno.isize` represent pointer-width integers on the current platform
- `t.koffi.struct(layout)` defines a Koffi struct on Node.js

## System library helpers

OS-specific helpers are available from `unffi/linux`, `unffi/macos`, and `unffi/windows`. Path resolution utilities are available from `unffi/paths`.

Linux and macOS export `openZlib()` for compression and checksums and `openSQLite3()` for version, string and SQL completeness checks. These require the installed native libraries. Windows exports `openWinmm()` for timers and multimedia device counts.

Import the helper for your platform from its library subpath.

```ts
import { openCoreFoundation } from 'unffi/macos/CoreFoundation'
import { openLibc } from 'unffi/linux/libc'
import { openKernel32 } from 'unffi/windows/kernel32'

await using cf = await openCoreFoundation()
console.log(cf.symbols.CFStringGetTypeID())

await using libc = await openLibc()
console.log(libc.symbols.getpid())

await using kernel32 = await openKernel32()
console.log(kernel32.symbols.GetCurrentProcessId())
```

The generated surface is intentionally conservative: unsupported ABI shapes such as C++ classes, Objective-C messaging, COM vtables, variadic functions, bitfields, and ownership-heavy structs are skipped until `unffi` can model them safely.

## Header generation plugins

Install the optional bundler peer with `bun add -d unplugin@^3.8.0`.

`unffi/unplugin` uses Zig or Clang to generate JavaScript bindings from project-local `.h` and `.hpp` files. It exports adapters for Vite, Rollup, Rolldown, Webpack, Rspack, Rsbuild, esbuild, Bun, Farm and Unloader. Watch builds invalidate the cached module when the configured header changes.

```ts
// vite.config.ts
import { vite as unffi } from 'unffi/unplugin'

export default {
  plugins: [
    unffi({
      entries: [
        {
          name: 'math',
          header: './native/math.h',
          libraryNames: ['./native/libmath'],
        },
      ],
    }),
  ],
}
```

```ts
import { openMath } from 'virtual:unffi/bindings/math'

await using math = await openMath()
```

Full API docs: [unffi.rajaniraiyn.dev](https://unffi.rajaniraiyn.dev)

## Agent skill

Install the [UnFFI skill](./skills/unffi/SKILL.md) for help selecting a binding, matching a C prototype and testing the result.

```sh
bunx skills add Rajaniraiyn/unffi --skill unffi
```

Tools can read the [guide index](https://unffi.rajaniraiyn.dev/llms.txt) and [native binding catalog](https://unffi.rajaniraiyn.dev/bindings.json).

## Development

Use [mise](https://mise.jdx.dev/) from the repository root. Review `mise.toml`, then run the following commands.

```sh
mise trust
mise install
mise run check
```

Run `bun check` to check all projects or `bun check -p tsconfig.deno.json` to focus on one adapter.
The core project checks scalar types, schemas and Wasm without runtime globals.
The shared project covers native types, paths, system schemas and Node-API compatibility.
Bun, Deno and Node each have their own adapter project. Only the test project combines all three sets of globals.
The files in `checks/` verify that unsupported globals stay unavailable.

Mise pins Bun, Node and Deno. Linux uses Zig for compilation and linking, plus libuuid, SQLite and zlib from conda-forge. The Linux OS tests use those libraries unless you set `UNFFI_LIBUUID_PATH`, `UNFFI_SQLITE3_PATH` or `UNFFI_ZLIB_PATH`. On macOS install the Xcode Command Line Tools. Windows uses system DLLs and needs Clang with the Windows SDK for the C fixture. Set `CC` to override the fixture compiler.

- `mise run test` builds the local fixture in `.fixtures/` and runs Bun and bundler checks.
- `mise run test:os` tests the current platform on all three runtimes.
- `mise run test:native` builds a Linux standalone executable with C, C++, Rust and Zig. Mise installs the task-specific Rust and Zig compilers.
- `mise run test:libs` checks the optional libraries on Linux using task-specific mise packages.
- `mise run test:wasm` compiles and exercises a C module on Linux.
- `MISE_NODE_VERSION=24 mise run test:node` exercises Koffi on Node 24.
- `mise run docs` serves the docs. `mise run docs:build` exports the static site.

## Releases

Bump `package.json` on `main`, then push a matching tag such as `v0.2.0`. GitHub Actions tests the tag, publishes the package to npm with provenance and attaches the same tarball to a GitHub release. Stable versions refresh the docs from `main`. Prereleases such as `v0.3.0-beta.1` use the `next` npm tag and leave the stable docs unchanged.

## License

MIT
