import { compileLibrary, implementation, type CompileOptions } from './generator/compile.js'
import { createHash } from 'node:crypto'
import { extname } from 'node:path'
import { readFileSync } from 'node:fs'
import { nativeSource, sourceLanguage, loadSource, type SourceOptions } from './generator/direct.js'
import { dirname, isAbsolute, resolve } from 'node:path'
import { createUnplugin } from 'unplugin'
import type { HeaderSource, LibraryBinding } from './generator/ir.js'
import { emitLibrary } from './generator/codegen.js'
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
  readonly entries?: readonly UnffiBindingEntry[]
  /** Resolve local C/C++ sources as typed bindings, even on hosts that drop import attributes. */
  readonly direct?: false | SourceOptions
  /** Compile local sources for the build host. Omit to open existing libraries by path. */
  readonly compile?: true | CompileOptions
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
  return virtualModule(entry, options).text
}

function virtualModule(entry: UnffiBindingEntry, options: Pick<UnffiPluginOptions, 'clangPath'>) {
  const content = readFileSync(entry.header, 'utf8')
  const header: HeaderSource = {
    path: resolve(entry.header),
    language: entry.language ?? sourceLanguage(entry.header),
    ...(entry.includeDirs !== undefined && { includeDirs: entry.includeDirs }),
    ...(entry.defines !== undefined && { defines: entry.defines }),
  }
  const parsed = parseHeaderWithClang(header, {
    content,
    platform: entry.platform ?? 'portable',
    ...(options.clangPath !== undefined && { clangPath: options.clangPath }),
  })
  const errors = parsed.diagnostics.filter((item) => item.level === 'error')
  if (errors.length > 0)
    throw new Error(errors.map((item) => item.message.replaceAll('<stdin>', () => header.path)).join('\n'))

  return emitLibrary(
    {
      name: entry.name,
      platform: entry.platform ?? 'portable',
      header,
      libraryNames: entry.libraryNames,
      ...(entry.env !== undefined && { env: entry.env }),
      declarations: parsed.declarations,
    },
    { importPrefix: 'unffi', format: 'javascript' },
    content,
  )
}

function bundleResult(output: ReturnType<typeof virtualModule>) {
  return {
    code: output.text,
    get map() {
      const map = output.map
      return {
        version: map.version,
        mappings: map.mappings,
        names: [...map.names],
        sources: map.sources.map((name) => name ?? ''),
        sourcesContent: [...(map.sourcesContent ?? [])],
      }
    },
  }
}

// Rollup 5 encodes import attributes into the ID passed to load.
function directPath(id: string) {
  if (!isAbsolute(id)) return
  const index = id.indexOf('?attributes=')
  if (index === -1) return nativeSource.test(id) ? id : undefined
  const path = id.slice(0, index)
  if (!nativeSource.test(path)) return
  const attrs = new URLSearchParams(id.slice(index + 1)).get('attributes')
  if (!attrs) return
  try {
    if (JSON.parse(attrs)?.type === 'ffi') return path
  } catch {
    // Unknown query parameters belong to the next loader.
    return
  }
}

export const unplugin = createUnplugin<UnffiPluginOptions | undefined>((options = {}, meta) => {
  const direct = options.direct !== false
  const settings = { ...(options.clangPath && { clangPath: options.clangPath }), ...options.direct }
  const pending = new Set<() => void>()
  function dispose() {
    for (const cleanup of pending) cleanup()
    pending.clear()
  }
  const entries = new Map((options.entries ?? []).map((entry) => [entry.name, entry]))
  const generated = new Map<string, ReturnType<typeof bundleResult>>()

  return {
    name: 'unffi-bindings',
    watchChange(id) {
      for (const [name, entry] of entries) {
        if (resolve(entry.header) === resolve(id)) generated.delete(name)
      }
    },
    bun: {
      loader: 'js',
      setup(build) {
        if (options.compile) build.onEnd(dispose)
      },
    },
    resolveId(id, importer) {
      if (direct && importer && nativeSource.test(id) && (id.startsWith('./') || id.startsWith('../'))) {
        return resolve(dirname(importer), id)
      }
      return resolveVirtualBindingId(id)
    },
    load(id) {
      const path = direct && directPath(id)
      try {
        if (path) {
          this.addWatchFile(path)
          let asset: { path: string; embedded: boolean } | undefined
          if (options.compile) {
            const file = implementation(path)
            this.addWatchFile(file)
            const binary = compileLibrary(file, settings, options.compile === true ? {} : options.compile)
            if (meta.framework === 'bun') {
              pending.add(binary[Symbol.dispose])
              asset = { path: binary.path, embedded: true }
            } else {
              try {
                const bytes = readFileSync(binary.path)
                const hash = createHash('sha256').update(bytes).digest('hex').slice(0, 16)
                const fileName = 'unffi-' + hash + extname(binary.path)
                this.emitFile({ type: 'asset', fileName, source: bytes })
                asset = { path: './' + fileName, embedded: false }
              } finally {
                binary[Symbol.dispose]()
              }
            }
          }
          const output = loadSource(path, settings, asset)
          if (options.diagnostics !== 'silent') {
            for (const diagnostic of output.diagnostics) this.warn(diagnostic.message)
          }
          return bundleResult(output)
        }
        if (!id.startsWith(resolvedPrefix)) return null
        const name = id.slice(resolvedPrefix.length)
        const entry = entries.get(name)
        if (!entry) return null
        this.addWatchFile(resolve(entry.header))
        const cached = generated.get(name)
        if (cached !== undefined) return cached

        const code = bundleResult(virtualModule(entry, options))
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
