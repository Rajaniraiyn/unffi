import assert from 'node:assert/strict'

// Resolve through package exports as a consumer would. Use the same entry path
// for each build so changes in generated names don't affect comparisons.
async function bundle(path, name, target = 'browser') {
  const { outputs } = await Bun.build({
    entrypoints: [import.meta.path],
    target,
    minify: true,
    plugins: [
      {
        name: 'consumer',
        setup(build) {
          build.onLoad({ filter: /bundles\.mjs$/ }, () => ({
            contents: `export { ${name} } from '${path}'`,
            loader: 'js',
          }))
        },
      },
    ],
  })
  assert.equal(outputs.length, 1)
  const code = await outputs[0].text()
  console.log(name, outputs[0].size, 'bytes minified,', Bun.gzipSync(code).length, 'gzip')
  return code
}

const schema = await bundle('unffi/types', 'defineSchema')
assert.doesNotMatch(schema, /process\.arch|buffer|pointer/)
const wasm = await bundle('unffi/wasm', 'bindWasm')
assert.doesNotMatch(wasm, /process\.arch|node:|bun:ffi|koffi|Deno\.dlopen/)
const metadata = await bundle('unffi/linux/libm', 'libmSchema', 'node')
assert.doesNotMatch(metadata, /koffi|node:fs|dlopen/)
const native = await bundle('unffi/linux/libm', 'openLibm', 'node')
assert.doesNotMatch(native, /bun:ffi|Deno\.dlopen|sqlite3_open|unplugin/)
for (const code of [schema, wasm, metadata, native]) {
  assert.doesNotMatch(code, /FinalizationRegistry|WeakRef|already tracked/)
}
assert.match(native, /libm\.so/)

const shared = await bundle('unffi/system/linux/libm', 'hypot', 'node')
assert.match(shared, /libm\.so/)
assert.doesNotMatch(shared, /bun:ffi|Deno\.dlopen|sqlite3_open|unplugin/)

// Check every platform without opening a foreign library on the build host.
const { exports: paths } = await Bun.file('package.json').json()
const scan = new Bun.Transpiler({ loader: 'js' })
for (const key of Object.keys(paths)) {
  const external = key.startsWith('./libs/') && key.endsWith('/binding')
  if (!external && !/^\.\/(linux|macos|windows)\//.test(key)) continue
  const name = key.slice(2)
  const metadata = await import('unffi/' + name)
  const schema = Object.keys(metadata).find((k) => k.endsWith('Schema'))
  const entry = import.meta.resolve(
    external ? 'unffi/' + name.slice(0, -'/binding'.length) : 'unffi/system/' + name,
  )
  assert.deepEqual(
    scan.scan(await Bun.file(new URL(entry)).text()).exports.sort(),
    Object.keys(metadata[schema]).sort(),
    name,
  )
}

const zstd = await bundle('unffi/libs/zstd', 'ZSTD_compress', 'node')
assert.doesNotMatch(zstd, /Brotli|LZ4_|uv_hrtime|sqlite3_open|Deno\.dlopen|bun:ffi/)
