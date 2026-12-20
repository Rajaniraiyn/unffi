import { spawnSync } from 'node:child_process'
import { existsSync, mkdtempSync, rmSync } from 'node:fs'
import { basename, extname, join } from 'node:path'
import { tmpdir } from 'node:os'
import { formatDefines } from './parser.js'
import { sourceLanguage, type SourceOptions } from './direct.js'

export interface CompileOptions {
  /** Paths to host compilers. Each invocation uses an argument array and no shell. */
  readonly cxx?: string
  readonly rustc?: string
  readonly zig?: string
  readonly env?: Readonly<Record<string, string>>
}

const extensions = ['.c', '.cc', '.cpp', '.cxx', '.rs', '.zig']

export function implementation(path: string) {
  const ext = extname(path)
  if (extensions.includes(ext)) return path
  const stem = path.slice(0, -ext.length)
  const files = extensions.map((suffix) => stem + suffix).filter((file) => existsSync(file))
  if (files.length !== 1)
    throw new Error(
      `[unffi] Expected one implementation beside ${path}, found ${files.length}. Use a matching .c, .cc, .cpp, .cxx, .rs or .zig file.`,
    )
  return files[0]!
}

/** Build one host shared library. The caller owns it until the bundler reads the asset. */
export function compileLibrary(file: string, source: SourceOptions, options: CompileOptions) {
  const ext = extname(file)
  const dir = mkdtempSync(join(tmpdir(), 'unffi-build-'))
  const dispose = () => rmSync(dir, { recursive: true, force: true })
  const suffix = process.platform === 'win32' ? '.dll' : process.platform === 'darwin' ? '.dylib' : '.so'
  const path = join(dir, basename(file, ext) + suffix)
  const env = { ...process.env, ...options.env }
  let command: string, args: string[]
  if (ext === '.rs') {
    command = options.rustc ?? env.RUSTC ?? 'rustc'
    args = ['--crate-type=cdylib', '--edition=2021', '--crate-name', 'unffi_native', '-O', file, '-o', path]
  } else if (ext === '.zig') {
    command = options.zig ?? env.ZIG ?? 'zig'
    args = ['build-lib', file, '-dynamic', '-OReleaseFast', '-femit-bin=' + path]
  } else {
    const cpp = (source.language ?? sourceLanguage(file)) === 'c++'
    const compiler = cpp ? (options.cxx ?? env.CXX) : env.CC
    command = compiler ?? source.clangPath ?? 'clang'
    args = [
      ...(cpp && !compiler ? ['--driver-mode=g++'] : []),
      '-x',
      cpp ? 'c++' : 'c',
      process.platform === 'darwin' ? '-dynamiclib' : '-shared',
      ...(process.platform === 'win32' ? [] : ['-fPIC']),
      '-O2',
      ...formatDefines(source.defines),
      ...(source.includeDirs ?? []).flatMap((dir) => ['-I', dir]),
      file,
      '-o',
      path,
    ]
  }
  try {
    const result = spawnSync(command, args, { env, encoding: 'utf8' })
    if (result.status !== 0 || !existsSync(path))
      throw new Error(
        `[unffi] ${command} failed for ${file}\n${result.error?.message ?? result.stderr.trim()}`,
      )
    return { path, dispose, [Symbol.dispose]: dispose }
  } catch (error) {
    dispose()
    throw error
  }
}
