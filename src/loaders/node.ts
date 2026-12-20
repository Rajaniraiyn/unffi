import { inlineSource } from '../generator/output.js'
import { registerHooks } from 'node:module'
import { fileURLToPath } from 'node:url'
import { loadSource, nativeSource } from '../generator/direct.js'

registerHooks({
  load(url, context, nextLoad) {
    if (url.startsWith('file:') && context.importAttributes?.type === 'ffi' && nativeSource.test(url)) {
      const output = loadSource(fileURLToPath(url))
      return {
        format: 'module',
        shortCircuit: true,
        source: process.sourceMapsEnabled ? inlineSource(output) : output.text,
      }
    }
    return nextLoad(url, context)
  },
})
