import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { mkdtempSync, writeFileSync, rmSync, mkdirSync, renameSync, readdirSync } from 'node:fs'
import { resolve } from 'node:path'
import { bun } from 'unffi/unplugin'

mkdirSync('.fixtures', { recursive: true })
const dir = mkdtempSync(resolve('.fixtures/compile-'))
const src = resolve(dir, 'src'),
  run = resolve(dir, 'run')
try {
  mkdirSync(src)
  mkdirSync(run)
  const write = (name, text) => writeFileSync(resolve(src, name), text)
  write('math.c', '#ifndef OFFSET\n#error Missing define\n#endif\nint add(int x){return x+OFFSET;}')
  write('more.cpp', 'extern "C" int twice(int x){return x*2;}')
  write('subtract.h', 'int sub(int x);')
  write('subtract.rs', '#[no_mangle] pub extern "C" fn sub(x:i32)->i32{x-1}')
  write('square.h', 'int square(int x);')
  write('square.zig', 'export fn square(x:i32)i32{return x*x;}')
  write(
    'main.ts',
    `
import {open as fromC} from './math.c' with {type:'ffi'}
import {open as fromCpp} from './more.cpp' with {type:'ffi'}
import {open as fromRust} from './subtract.h' with {type:'ffi'}
import {open as fromZig} from './square.h' with {type:'ffi'}
using c=fromC()
using cpp=fromCpp()
using rust=fromRust()
using zig=fromZig()
console.log(c.symbols.add(40),cpp.symbols.twice(21),rust.symbols.sub(43),zig.symbols.square(7))`,
  )
  const outfile = resolve(dir, 'app')
  const outdir = resolve(dir, 'dist')
  const build = (output) =>
    Bun.build({
      entrypoints: [resolve(src, 'main.ts')],
      target: 'bun',
      ...output,
      plugins: [bun({ compile: true, direct: { defines: { OFFSET: 2 } } })],
    })
  assert.equal((await build({ outdir })).success, true)
  assert.equal((await build({ compile: { outfile } })).success, true)
  renameSync(outfile, resolve(run, 'app'))
  rmSync(src, { recursive: true })
  // The library URLs must resolve relative to the bundle even from a different cwd.
  const options = { cwd: run, encoding: 'utf8', env: { PATH: '' } }
  assert.equal(execFileSync(process.execPath, [resolve(outdir, 'main.js')], options).trim(), '42 42 42 49')
  rmSync(outdir, { recursive: true })
  assert.deepEqual(readdirSync(run), ['app'])
  assert.equal(execFileSync('./app', [], options).trim(), '42 42 42 49')
} finally {
  rmSync(dir, { recursive: true, force: true })
}
