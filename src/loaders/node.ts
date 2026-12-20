import { registerHooks } from 'node:module'
import { fileURLToPath } from 'node:url'
import { loadSource, nativeSource } from '../generator/direct.js'

registerHooks({
  load(url, context, nextLoad) {
    if (url.startsWith('file:') && context.importAttributes?.type === 'unffi' && nativeSource.test(url)) {
      return { format: 'module', shortCircuit: true, source: loadSource(fileURLToPath(url)).text }
    }
    return nextLoad(url, context)
  },
})
