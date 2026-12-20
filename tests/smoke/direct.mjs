import { execFileSync } from 'node:child_process'
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { bun } from 'unffi/unplugin'

const dir = mkdtempSync(resolve('tests/smoke/native-'))
try {
  const entry = resolve(dir, 'main.mjs')
  writeFileSync(
    resolve(dir, 'math.h'),
    `
 int add_i32(int a,int b);
 void sort_i32(int *arr, int len, int (*cmp)(int,int));`,
  )
  writeFileSync(resolve(dir, 'more.c'), 'int identity_i32(int value) { return value; }')
  writeFileSync(
    entry,
    `
 import {open} from './math.h' with {type:'unffi'}
 import {open as openMore} from './more.c' with {type:'unffi'}
 import assert from 'node:assert/strict'
 using math=open('./.fixtures/math')
 assert.equal(math.symbols.add_i32(20,22),42)
 const input=new Int32Array([99,3,1,2,100])
 math.symbols.sort_i32(input.subarray(1,4),3,(a,b)=>a-b)
 assert.deepEqual(input,new Int32Array([99,1,2,3,100]))
 await using more=await openMore('./.fixtures/math')
 assert.equal(more.symbols.identity_i32(42),42)
 `,
  )
  const flags = ['--preload', 'unffi/register', entry]
  execFileSync(process.execPath, flags, { stdio: 'inherit' })
  execFileSync('node', ['--import', 'unffi/register', entry], { stdio: 'inherit' })
  execFileSync('node', ['--no-experimental-ffi', '--import', 'unffi/register', entry], { stdio: 'inherit' })
  const { outputs } = await Bun.build({
    target: 'bun',
    entrypoints: [entry],
    external: ['unffi', 'unffi/*'],
    plugins: [bun({ direct: true })],
  })
  const bundle = resolve(dir, 'bundle.mjs')
  await Bun.write(bundle, outputs[0])
  await import(bundle)
  // A prebuilt module does not require a runtime loader or Clang in Deno.
  const deno = resolve(dir, 'deno.mjs')
  const { loadSource } = await import('unffi/generator')
  writeFileSync(
    deno,
    loadSource(resolve(dir, 'math.h')).text +
      `
  await using library = await open('./.fixtures/math')
  const values = new Int32Array([99,3,1,2,100])
  library.symbols.sort_i32(values.subarray(1,4),3,(a,b)=>a-b)
  if(values.join()!=='99,1,2,3,100') throw new Error('unexpected buffer')
  `,
  )
  execFileSync('deno', ['run', '--allow-read', '--allow-env', '--allow-ffi', deno], { stdio: 'inherit' })
} finally {
  rmSync(dir, { recursive: true, force: true })
}
