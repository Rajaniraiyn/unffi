import { expect, test } from 'bun:test'
import { defineSchema, pickSymbols, t } from '../src/types.js'

test('selects exact definitions without copying their callback tokens', () => {
  const schema = defineSchema({
    apply: { args: [t.fn([t.i32], t.i32), t.i32], returns: t.i32 },
    noop: { args: [], returns: t.void },
  })
  const subset = pickSymbols(schema, 'apply')
  expect(Object.keys(subset)).toEqual(['apply'])
  expect(subset.apply).toBe(schema.apply)
  expect(() => pickSymbols(schema, 'toString' as 'noop')).toThrow('Unknown symbol')
})

test('typed buffer metadata preserves the view name without allocating a view', () => {
  expect(t.view(Float64Array).kind).toBe('buffer')
  expect(t.view(Float64Array).viewName).toBe('Float64Array')
  expect(t.buffer).toBe(t.view<DataView>())
  expect(t.buffer.viewName).toBeUndefined()
})
