import { execFileSync } from 'node:child_process'
import { copyFileSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { suffix } from 'bun:ffi'
import { bun } from 'unffi/unplugin'

const dir = mkdtempSync(resolve('tests/smoke/native-'))
try {
  for (const name of ['math', 'more'])
    copyFileSync('.fixtures/math.' + suffix, resolve(dir, name + '.' + suffix))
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
 import {add_i32, sort_i32} from './math.h' with {type:'ffi'}
 import * as more from './more.c' with {type:'ffi'}
 import assert from 'node:assert/strict'

 assert.equal(add_i32(20,22),42)
 const input=new Int32Array([99,3,1,2,100])
 sort_i32(input.subarray(1,4),3,(a,b)=>a-b)
 assert.deepEqual(input,new Int32Array([99,1,2,3,100]))

 assert.equal(more.identity_i32(42),42)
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
    plugins: [bun()],
  })
  const bundle = resolve(dir, 'bundle.mjs')
  await Bun.write(bundle, outputs[0])
  await import(bundle)
  // A prebuilt module does not require a runtime loader or Clang in Deno.
  const deno = resolve(dir, 'deno.mjs')
  const { loadSource } = await import('unffi/generator')
  writeFileSync(resolve(dir, 'generated.mjs'), loadSource(resolve(dir, 'math.h')).text)
  writeFileSync(
    deno,
    `
  import {sort_i32} from './generated.mjs'
  const values = new Int32Array([99,3,1,2,100])
  sort_i32(values.subarray(1,4),3,(a,b)=>a-b)
  if(values.join()!=='99,1,2,3,100') throw new Error('unexpected buffer')
  `,
  )
  execFileSync('deno', ['run', '--allow-read', '--allow-env', '--allow-ffi', deno], { stdio: 'inherit' })
} finally {
  rmSync(dir, { recursive: true, force: true })
}
