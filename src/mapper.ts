import { dirname, resolve } from 'node:path'
import { createMessageConnection } from 'vscode-jsonrpc/node'
import { transformSource, type SourceOptions } from './generator/direct.js'

// TypeScript may share one process between projects. Only the host owns stdout.
const rpc = createMessageConnection(process.stdin, process.stdout)
const projects = new Map<string, SourceOptions>()
interface Output {
  text: string
  extension: '.ts'
  mappings?: ReturnType<typeof transformSource>['mappings']
  diagnostics?: { messageText: string; code: number; start: number; length: number }[]
}
interface Project {
  projectHandle: string
}
// Clang reports byte columns. The mapper negotiates UTF-16 offsets with the host.
function clangDiagnostic(error: unknown, content: string) {
  const messageText = error instanceof Error ? error.message : String(error)
  const match = /^<stdin>:(\d+):(\d+): (?:fatal )?error: (.*)$/m.exec(messageText)
  if (!match) return { messageText, code: 1, start: 0, length: 0 }
  const bytes = Buffer.from(content)
  let start = 0
  for (let line = 1; line < Number(match[1]); line++) {
    const next = bytes.indexOf(10, start)
    if (next < 0) break
    start = next + 1
  }
  const offset = bytes.toString('utf8', 0, start + Number(match[2]) - 1).length
  return { messageText: match[3]!, code: 1, start: offset, length: 0 }
}

rpc.onRequest('initialize', () => ({ positionEncoding: 'utf-16', diagnosticSource: 'unffi' }))
rpc.onRequest(
  'openProject',
  ({
    projectHandle,
    configFileName,
    options = {},
  }: Project & { configFileName: string; options?: SourceOptions }) => {
    const root = dirname(configFileName)
    projects.set(projectHandle, {
      ...options,
      ...(options.includeDirs && { includeDirs: options.includeDirs.map((dir) => resolve(root, dir)) }),
    })
    return {}
  },
)
rpc.onRequest('closeProject', ({ projectHandle }: Project) => {
  projects.delete(projectHandle)
  return null
})
rpc.onRequest(
  'transform',
  ({ projectHandle, fileName, content }: Project & { fileName: string; content: string }): Output => {
    try {
      const { text, mappings, diagnostics } = transformSource(
        fileName,
        content,
        projects.get(projectHandle),
        'editor',
      )
      const error = diagnostics.find((item) => item.level === 'error')
      if (error)
        return { text, extension: '.ts', mappings, diagnostics: [clangDiagnostic(error.message, content)] }
      return { text, extension: '.ts', mappings }
    } catch (error) {
      return {
        text: 'export {}',
        extension: '.ts',
        diagnostics: [clangDiagnostic(error, content)],
      }
    }
  },
)
rpc.listen()
