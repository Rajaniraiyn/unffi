import { performance } from 'node:perf_hooks'
import { resolve } from 'node:path'
import { dlopen, t } from 'unffi'

await using lib = await dlopen(resolve('.fixtures/math'), {
  add_i32: { args: [t.i32, t.i32], returns: t.i32 },
  sum_i32: { args: [t.view(), t.i32], returns: t.i32 },
  greet: { args: [t.cstring], returns: t.cstring },
  apply: { args: [t.fn([t.i32], t.i32), t.i32], returns: t.i32 },
})
function measure(name, call) {
  const samples = []
  let checksum = 0
  for (let round = 0; round < 8; round++) {
    const start = performance.now()
    for (let i = 0; i < 100000; i++) checksum += call(i)
    if (round) samples.push((performance.now() - start) * 10)
  }
  samples.sort((a, b) => a - b)
  console.log(name, samples[3].toFixed(1), 'ns/call', { checksum })
}
const data = new Int32Array([99, 1, 2, 3]).subarray(1)
measure('buffer view', () => lib.symbols.sum_i32(data, data.length))
const increment = (x) => x + 1
measure('integer', (i) => lib.symbols.add_i32(i, 1))
measure('UTF-8', () => lib.symbols.greet('héllo').length)
measure('callback', (i) => lib.symbols.apply(increment, i))
