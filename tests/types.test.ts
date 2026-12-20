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
