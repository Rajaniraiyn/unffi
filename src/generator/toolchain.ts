import { spawnSync, type SpawnSyncOptionsWithStringEncoding } from 'node:child_process'

type Invocation = {
  clangPath?: string | undefined
  cpp: boolean
  ast?: boolean
}

function missing(error: Error | undefined) {
  return error !== undefined && 'code' in error && error.code === 'ENOENT'
}

/** Keep explicit tool choices and compiler diagnostics authoritative. */
export function runCompiler(
  { clangPath, cpp, ast }: Invocation,
  args: string[],
  options: SpawnSyncOptionsWithStringEncoding,
) {
  const zig = (options.env ?? process.env).ZIG
  if (clangPath || !zig) {
    const command = clangPath ?? 'clang'
    const flags = ast ? ['-fsyntax-only'] : cpp ? ['--driver-mode=g++'] : []
    const result = spawnSync(command, [...flags, ...args], options)
    if (clangPath || !missing(result.error)) return { command, result, viaZig: false }
  }

  // -E routes the AST to stdout without making Zig wait for an object file.
  const command = zig || 'zig'
  const flags = [cpp ? 'c++' : 'cc']
  if (ast) flags.push('-E')
  const result = spawnSync(command, [...flags, ...args], options)
  if (!zig && missing(result.error)) {
    result.error = new Error('Install Clang or Zig to process C and C++ sources.')
  }
  return { command, result, viaZig: true }
}
