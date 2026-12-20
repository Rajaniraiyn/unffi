import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { mkdtempSync, rmSync, symlinkSync, writeFileSync, mkdirSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

const cwd = mkdtempSync(join(tmpdir(), 'unffi-mapper-'))
function write(file, source) {
  writeFileSync(join(cwd, file), source)
}
function check() {
  const result = spawnSync(process.execPath, ['check', '--runExternalCode', '--no-pretty'], {
    cwd,
    encoding: 'utf8',
    timeout: 15000,
  })
  if (result.error) throw result.error
  return { status: result.status, log: result.stdout + result.stderr }
}
try {
  mkdirSync(join(cwd, 'node_modules'))
  symlinkSync(process.cwd(), join(cwd, 'node_modules/unffi'), 'junction')
  write(
    'tsconfig.json',
    JSON.stringify({
      compilerOptions: {
        target: 'esnext',
        module: 'preserve',
        customConditions: ['bun'],
        strict: true,
        noEmit: true,
        types: [],
      },
      contentMappers: [
        { package: 'unffi', options: { compile: true, includeDirs: ['include'], defines: { MATH: 1 } } },
      ],
      files: ['main.ts'],
    }),
  )
  mkdirSync(join(cwd, 'include'))
  write('include/shared.h', '#ifndef MATH\n#error missing define\n#endif')
  write('math.h', '#include <shared.h>\nint add(int a,int b); void scale(double *data, int length);')
  write('source.c', 'double twice(double n) {return 2*n;}')
  write(
    'cpp.hpp',
    'using Count = unsigned int;\n#define API(fn) extern "C" Count api_##fn(void) noexcept;\nAPI(count)',
  )
  write(
    'main.ts',
    `import { open, schema } from './math.h' with { type: 'ffi' }
import { schema as c } from './source.c' with {type:'ffi'}
import { schema as cpp } from './cpp.hpp' with {type:'ffi'}
using lib=open()
await using second=await open('./math')
second.symbols.scale(new Float64Array(2),2)
// @ts-expect-error A double pointer requires 64-bit elements.
second.symbols.scale(new Float32Array(2),2)
const result:number = lib.symbols.add(1,2)
schema.add
c.twice
const argc:0 = cpp.api_count.args.length
// @ts-expect-error Native arguments retain their types.
lib.symbols.add('bad',2)
// @ts-expect-error Only declared functions are available.
schema.unknown`,
  )
  const valid = check()
  assert.equal(valid.status, 0, valid.log)
  write(
    'main.ts',
    `import {schema} from './math.h' with {type:'ffi'}
const ok:number = schema.ready.args.length
// @ts-expect-error The recovered schema must still reject missing names.
schema.invalid`,
  )
  write('math.h', 'int ready(int);\nint broken(;')
  const partial = check()
  assert.equal(partial.status, 1, partial.log)
  assert.match(partial.log, /math\.h\(2,12\): error unffi1/)
  assert.doesNotMatch(partial.log, /main\.ts.*error TS/)
  write('math.h', '// π\nint broken(;')
  const invalid = check()
  assert.equal(invalid.status, 1, invalid.log)
  assert.match(invalid.log, /math\.h\(2,12\): error unffi1/)
} finally {
  rmSync(cwd, { recursive: true, force: true })
}
