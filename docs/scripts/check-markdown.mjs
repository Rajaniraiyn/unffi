// Check the actual static files served by GitHub Pages, including pages omitted from the sidebar.
import assert from 'node:assert/strict'
import { readFileSync, readdirSync } from 'node:fs'
import { posix } from 'node:path'
import { siteUrl, docsContentRoute } from '../lib/shared.ts'

const read = (path) => readFileSync('out' + path, 'utf8')
const index = read('/llms.txt')
const full = read('/llms-full.txt')
const links = [...index.matchAll(/^- \[.+?\]\((https?:\/\/[^)]+\/content\.md)\)/gm)].map(
  ([, href]) => new URL(href),
)
const expected = readdirSync('content/docs', { recursive: true })
  .filter((name) => name.endsWith('.mdx'))
  .map((name) => {
    const slug = name
      .replaceAll('\\', '/')
      .replace(/(?:^|\/)index\.mdx$/, '')
      .replace(/\.mdx$/, '')
    return posix.join(docsContentRoute, slug, 'content.md')
  })
assert.deepEqual(links.map((link) => link.pathname).sort(), expected.sort())
assert.equal(links[0].pathname, docsContentRoute + '/content.md')
assert.match(index, /^# UnFFI\n\n> /)
assert.match(full, /^# UnFFI\n/)
// The guides link to static assets with native anchors, outside the Next.js router.
const agents = read('/docs/agents.html')
for (const [file, type] of [
  ['llms.txt', 'text/plain'],
  ['llms-full.txt', 'text/plain'],
  ['bindings.json', 'application/json'],
]) {
  const anchor = agents.match(/<a [^>]+>/g)?.find((tag) => tag.includes(`href="/${file}"`))
  assert.ok(anchor?.includes(`type="${type}"`), `Missing direct link to ${file}`)
}
let cursor = 0
for (const link of links) {
  assert.equal(link.origin, siteUrl)
  const page = read(link.pathname)
  const start = full.indexOf(page, cursor)
  assert.ok(start >= cursor, `Missing or out-of-order guide: ${link}`)
  assert.equal(full.indexOf(page, start + page.length), -1, `Duplicate guide: ${link}`)
  cursor = start + page.length
  assert.match(page, /^# .+\n\n<https:\/\/.+>\n\n\S/)
  assert.doesNotMatch(
    page,
    /^\s*<\/?(?:Tabs?|Cards?|Callout|Accordions?)\b|\[#[\w-]+\]$|^\x60\x60\x60.*twoslash|^\s*\/\/\s*\^\?/m,
    link.href,
  )
  const prose = page.replace(/^```[^\n]*\n[\s\S]*?^```$/gm, '')
  assert.doesNotMatch(prose, /^```|\]\(\//m, link.href)
  for (const [, href] of prose.matchAll(/\]\((https?:\/\/[^)]+)\)/g)) {
    const { origin, pathname, hash } = new URL(href)
    if (origin !== siteUrl) continue
    const file =
      pathname === '/' ? '/index.html' : pathname.startsWith('/docs') ? pathname + '.html' : pathname
    const target = read(file)
    if (hash) assert.ok(target.includes(`id="${hash.slice(1)}"`), `Missing anchor: ${href}`)
  }
}
console.log(`Verified ${links.length} Markdown guides and both text exports`)
