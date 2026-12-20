import { execFileSync } from 'node:child_process'
import { join } from 'node:path'

export function library(tool: string, file: string) {
  const prefix = execFileSync('mise', ['where', 'conda:' + tool], { encoding: 'utf8' }).trim()
  return join(prefix, 'lib', file)
}
