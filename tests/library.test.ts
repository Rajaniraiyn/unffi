import { moduleSymbols, openModule } from '../src/binding.js'
import { createLibraryTracker } from '../src/diagnostics.js'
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

test('tracking preserves identity and follows synchronous and asynchronous scope exit', async () => {
  const leaks: string[] = []
  const tracker = createLibraryTracker((label) => leaks.push(label))
  const handle = library({}, undefined)
  {
    await using outer = tracker.track(handle, 'outer')
    expect(outer).toBe(handle)
    expect(() => tracker.track(handle, 'duplicate')).toThrow('already tracked')
    {
      using inner = tracker.track(library({}, undefined), 'inner')
      expect(inner.symbols).toEqual({})
      expect(tracker.pending()).toEqual(['outer', 'inner'])
    }
    expect(tracker.pending()).toEqual(['outer'])
  }
  expect(tracker.pending()).toEqual([])
  expect(leaks).toEqual([])
})

test('tracking ends even when native cleanup throws', () => {
  const tracker = createLibraryTracker(() => {})
  const handle = tracker.track(
    library({}, () => {
      throw new Error('release')
    }),
    'failed',
  )
  expect(() => handle[Symbol.dispose]()).toThrow('release')
  expect(tracker.pending()).toEqual([])
})

test('module initialization never awaits the native symbol table', async () => {
  let calls = 0
  const then = () => {
    calls++
    return 42
  }
  const owner = { symbols: { then } }
  const source = { file: 'test.h', positions: '1:5' }
  const schema = { then: { args: [], returns: t.i32 } }
  const handle = openModule(schema, () => owner, source, './example', import.meta.url)
  expect(handle).toBe(owner)
  const { then: fn } = moduleSymbols(await handle)
  expect(calls).toBe(0)
  expect(fn).toBe(then)
  expect(fn()).toBe(42)
})
