import { expect, test } from 'bun:test'
import { library } from '../src/library.js'
import { t } from '../src/types.js'
import { CallbackRegistry } from '../src/adapters/callbacks.js'

test('disposal preserves callable identity and releases exactly once, including reentry', async () => {
  const identity = (x: number) => x
  let releases = 0
  const handle = library<{ identity: { args: [typeof t.i32]; returns: typeof t.i32 } }>({ identity }, () => {
    releases++
    handle[Symbol.dispose]()
  })
  expect('close' in handle).toBe(false)
  expect(handle.symbols.identity).toBe(identity)
  {
    await using first = handle
    using second = first
    expect(second.symbols.identity(42)).toBe(42)
  }
  handle[Symbol.dispose]()
  expect(releases).toBe(1)
})

test('async disposal rejects on cleanup failure and does not release twice', async () => {
  let count = 0
  const handle = library({}, () => {
    count++
    throw new Error('failed cleanup')
  })
  await expect(handle[Symbol.asyncDispose]()).rejects.toThrow('failed cleanup')
  handle[Symbol.dispose]()
  expect(count).toBe(1)
})

test('view constraints reuse a buffer descriptor', () => {
  expect(t.buffer).toBe(t.view<Float64Array>())
  expect(t.buffer).toBe(t.view<Int32Array>())
})

test('a failed callback release does not strand the other registrations', () => {
  const registry = new CallbackRegistry<number>()
  const entries = registry.forType(t.fn([], t.void))
  entries.set(() => {}, 1)
  entries.set(() => {}, 2)
  const released: number[] = []
  expect(() =>
    registry.close((id) => {
      released.push(id)
      if (id === 1) throw new Error('release failed')
    }),
  ).toThrow('release failed')
  expect(released).toEqual([1, 2])
  expect(() => registry.forType(t.i32)).toThrow('closed')
})
