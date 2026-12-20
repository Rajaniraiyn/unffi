import { describe, expect, test } from 'bun:test'
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { resolve } from 'node:path'
import {
  generateBindingModule,
  resolveVirtualBindingId,
  unplugin,
  virtualBindingId,
} from '../../src/unplugin.js'

describe('unffi unplugin integration', () => {
  test('builds stable virtual binding ids', () => {
    expect(virtualBindingId('math')).toBe('virtual:unffi/bindings/math')
    expect(resolveVirtualBindingId('virtual:unffi/bindings/math')).toBe('\0unffi:bindings:math')
    expect(resolveVirtualBindingId('other')).toBeNull()
  })

  test('generates a virtual module from a header entry', () => {
    const code = generateBindingModule({
      name: 'FixtureLib',
      header: resolve('tests/fixtures/headers/basic.h'),
      libraryNames: ['libfixture.so'],
      env: 'UNFFI_FIXTURE_PATH',
    })
      .replace(/\s+/g, ' ')
      .replaceAll('[ ', '[')
      .replaceAll(' ]', ']')

    expect(code).toContain('export const fixtureLibSchema')
    expect(code).toContain('getpid: { args: [], returns: t.i32 }')
    expect(code).toContain('strlen: { args: [t.cstring], returns: t.u64 }')
    expect(code).toContain('strcmp: { args: [t.cstring, t.cstring], returns: t.i32 }')
    expect(code).toContain('dlopen: { args: [t.cstring, t.i32], returns: t.pointer }')
    expect(code).toContain('createLibraryOpener(fixtureLibSchema, dlopen,')
    expect(code).not.toContain('platform: "linux"')
    expect(code).toContain('export const openFixtureLib')
  })

  test('watches the header and regenerates cached bindings on edits', async () => {
    const dir = mkdtempSync(resolve('tests/unplugin/fixture-'))
    try {
      const header = resolve(dir, 'fixture.h')
      writeFileSync(header, 'int first(void);')
      const plugin = unplugin.raw(
        {
          entries: [{ name: 'fixture', header, libraryNames: ['libfixture.so'] }],
        },
        { framework: 'vite' },
      ) as {
        load(id: string): { code: string; map: { sources: string[] } }
        watchChange(id: string, change: { event: 'update' }): void
      }
      const id = '\0unffi:bindings:fixture'
      const watched = new Set<string>()
      const context = {
        addWatchFile(file: string) {
          watched.add(file)
        },
      }
      const load = () => plugin.load.call(context, id).code
      expect(await load()).toContain('first:')
      expect(watched.has(header)).toBe(true)
      writeFileSync(header, 'int second(void);')
      expect(await load()).toContain('first:')
      plugin.watchChange(header, { event: 'update' })
      expect(await load()).toContain('second:')
    } finally {
      rmSync(dir, { recursive: true, force: true })
    }
  })
})

test('direct imports can be disabled and handle Rollup 5 attribute IDs', () => {
  const header = resolve('tests/fixtures/headers/basic.h')
  const context = {
    addWatchFile(file: string) {
      expect(file).toBe(header)
    },
  }
  const loader = (direct = true) =>
    unplugin.raw(direct ? {} : { direct: false }, { framework: 'rollup' }) as {
      load(id: string): { code: string; map: { sources: string[] } } | null
    }
  const attributed = (type: string) => header + '?attributes=' + encodeURIComponent(JSON.stringify({ type }))
  expect(loader(false).load.call(context, header)).toBeNull()
  expect(loader(true).load.call(context, attributed('text'))).toBeNull()
  const result = loader(true).load.call(context, attributed('ffi'))!
  expect(result.code).toContain('export const getpid = symbols.getpid')
  expect(result.map.sources).toEqual([header])
})
