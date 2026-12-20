import { pathToFileURL } from 'node:url'
import { inlineSource } from '../generator/output.js'
import { plugin } from 'bun'
import { dirname, resolve } from 'node:path'
import { loadSource, nativeSource } from '../generator/direct.js'

// Runtime resolution must finish synchronously. The build-time unplugin hooks
// can return promises, so only the transform is shared here.
plugin({
  name: 'unffi',
  setup(build) {
    build.onResolve({ filter: nativeSource }, ({ path, importer, with: attributes }) => {
      if (attributes?.type && attributes.type !== 'ffi') return
      if (!path.startsWith('./') && !path.startsWith('../')) return
      return { path: resolve(dirname(importer), path), namespace: 'unffi' }
    })
    build.onLoad({ filter: nativeSource, namespace: 'unffi' }, ({ path }) => ({
      contents: inlineSource(
        loadSource(path, {}, { path: pathToFileURL(path.replace(nativeSource, '')).href, embedded: false }),
      ),
      loader: 'js',
    }))
  },
})
