import { resolve } from 'node:path'
import { createUnplugin } from 'unplugin'
import type { HeaderSource, LibraryBinding } from './generator/ir.js'
import { generateLibraryModule } from './generator/codegen.js'
import { parseHeaderWithClang } from './generator/parser.js'

export interface UnffiBindingEntry {
  readonly name: string
  readonly header: string
  readonly language?: HeaderSource['language']
  readonly includeDirs?: readonly string[]
  readonly defines?: HeaderSource['defines']
  readonly libraryNames: readonly string[]
  readonly env?: string
  readonly platform?: LibraryBinding['platform']
}

export interface UnffiPluginOptions {
  readonly entries: readonly UnffiBindingEntry[]
  readonly diagnostics?: 'silent' | 'warn' | 'error'
  readonly clangPath?: string
}

const virtualPrefix = 'virtual:unffi/bindings/'
const resolvedPrefix = '\0unffi:bindings:'

export function virtualBindingId(name: string): string {
  return `${virtualPrefix}${name}`
}

export function resolveVirtualBindingId(id: string): string | null {
  if (id.startsWith(virtualPrefix)) return `${resolvedPrefix}${id.slice(virtualPrefix.length)}`
  return null
}

export function generateBindingModule(
  entry: UnffiBindingEntry,
  options: Pick<UnffiPluginOptions, 'clangPath'> = {},
): string {
  const header: HeaderSource = {
    path: entry.header,
    language:
      entry.language ?? (entry.header.endsWith('.hpp') || entry.header.endsWith('.hxx') ? 'c++' : 'c'),
    ...(entry.includeDirs !== undefined && { includeDirs: entry.includeDirs }),
    ...(entry.defines !== undefined && { defines: entry.defines }),
  }
  const parsed = parseHeaderWithClang(header, {
    platform: entry.platform ?? 'portable',
    ...(options.clangPath !== undefined && { clangPath: options.clangPath }),
  })
  const errors = parsed.diagnostics.filter((item) => item.level === 'error')
  if (errors.length > 0) throw new Error(errors.map((item) => item.message).join('\n'))

  return generateLibraryModule(
    {
      name: entry.name,
      platform: entry.platform ?? 'portable',
      header,
      libraryNames: entry.libraryNames,
      ...(entry.env !== undefined && { env: entry.env }),
      declarations: parsed.declarations,
    },
    { importPrefix: 'unffi', format: 'javascript' },
  )
}

export const unplugin = createUnplugin<UnffiPluginOptions>((options) => {
  const entries = new Map(options.entries.map((entry) => [entry.name, entry]))
  const generated = new Map<string, string>()

  return {
    name: 'unffi-bindings',
    watchChange(id) {
      for (const [name, entry] of entries) {
        if (resolve(entry.header) === resolve(id)) generated.delete(name)
      }
    },
    resolveId(id) {
      return resolveVirtualBindingId(id)
    },
    load(id) {
      if (!id.startsWith(resolvedPrefix)) return null
      const name = id.slice(resolvedPrefix.length)
      const entry = entries.get(name)
      if (!entry) return null
      this.addWatchFile(resolve(entry.header))
      const cached = generated.get(name)
      if (cached !== undefined) return cached

      try {
        const code = generateBindingModule(entry, options)
        generated.set(name, code)
        return code
      } catch (error) {
        const message = error instanceof Error ? error.message : String(error)
        if (options.diagnostics === 'silent') return 'export {}'
        if (options.diagnostics === 'warn') {
          this.warn(message)
          return 'export {}'
        }
        throw error
      }
    },
  }
})

export const vite: typeof unplugin.vite = unplugin.vite
export const rollup: typeof unplugin.rollup = unplugin.rollup
export const webpack: typeof unplugin.webpack = unplugin.webpack
export const rspack: typeof unplugin.rspack = unplugin.rspack
export const esbuild: typeof unplugin.esbuild = unplugin.esbuild
export const bun: typeof unplugin.bun = unplugin.bun
export const rsbuild: typeof unplugin.rsbuild = unplugin.rsbuild
export const rolldown: typeof unplugin.rolldown = unplugin.rolldown
export const farm: typeof unplugin.farm = unplugin.farm
export const unloader: typeof unplugin.unloader = unplugin.unloader
