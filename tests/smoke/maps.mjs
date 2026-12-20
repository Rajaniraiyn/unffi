import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { suffix } from 'bun:ffi'
import { copyFileSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { inlineSource, transformSource } from 'unffi/generator'

const dir = mkdtempSync(resolve('tests/smoke/locations-'))
try {
  const header = resolve(dir, 'math.h')
  const content = 'int add_i32(int,int);\r\n/* π */ double missing(double);'
  writeFileSync(header, content)
  const output = transformSource(header, content, {}, 'javascript')
  const file = resolve(dir, 'generated.mjs')
  writeFileSync(file, inlineSource(output))
  const test = resolve(dir, 'test.mjs')
  // Exercise a real mapped stack frame in the generated schema initializer.
  writeFileSync(
    test,
    `import 'unffi';import {t} from 'unffi/types'
 Object.defineProperty(t,'f64',{get(){throw new Error('test conversion')}})
 await import('./generated.mjs')`,
  )
  const result = spawnSync('node', ['--enable-source-maps', test], { encoding: 'utf8' })
  assert.equal(result.status, 1)
  assert.match(result.stderr, /math\.h:2:16/)
  copyFileSync('.fixtures/math.' + suffix, resolve(dir, 'math.' + suffix))
  await assert.rejects(import(file), /math\.h:2:16: .*missing/)
} finally {
  rmSync(dir, { recursive: true, force: true })
}
