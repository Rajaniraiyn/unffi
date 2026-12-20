import { writeFile } from 'node:fs/promises'
import pkg from '../../package.json' with { type: 'json' }
import { t } from 'unffi/types'

// Only inspect schema metadata. Never load the host's system libraries here.
const tokens = new Map(Object.entries(t).map(([name, type]) => [type, name]))
const label = (type) => tokens.get(type) ?? type.kind
const bindings = []
for (const path of Object.keys(pkg.exports).sort()) {
  if (!/^\.\/(linux|macos|windows)\//.test(path)) continue
  const [, platform, library] = path.split('/')
  const module = await import('unffi' + path.slice(1))
  const opener = Object.keys(module).find((name) => name.startsWith('open'))
  const schema = Object.keys(module).find((name) => name.endsWith('Schema'))
  if (!opener || !schema) throw new Error(`Missing binding metadata in ${path}`)
  for (const [name, def] of Object.entries(module[schema])) {
    bindings.push({
      platform,
      library,
      opener,
      module: `unffi/system/${platform}/${library}`,
      name,
      args: def.args.map(label),
      result: label(def.returns),
    })
  }
}
await writeFile(new URL('../lib/bindings.generated.json', import.meta.url), JSON.stringify(bindings))
console.log(`Indexed ${bindings.length} platform bindings`)
