import { replaceSource } from 'fumadocs-core/mdx-plugins/stringifier'
import type { Root } from 'mdast'
import type { Plugin } from 'unified'
import { visit } from 'unist-util-visit'
import { absoluteUrl } from './url'

// Edit only the Markdown projection. Keep the interactive MDX and search data intact.
export const remarkMarkdown: Plugin<[], Root> = () => (tree, file) => {
  visit(tree, (node) => {
    if (node.type === 'link' && node.url.startsWith('/')) {
      replaceSource(file, node, (s) => `[${s.inner(node)}](${absoluteUrl(node.url)})`, 'markdown')
    }
    if (node.type === 'code' && node.meta) {
      const title = /title="([^"]+)"/.exec(node.meta)?.[1]
      const body = node.meta.includes('twoslash')
        ? node.value.replace(/^[ \t]*\/\/[ \t]*\^\?.*\n?/gm, '')
        : node.value
      const fence = body.includes('```') ? '````' : '```'
      replaceSource(
        file,
        node,
        (title ? `**${title}**\n\n` : '') + `${fence}${node.lang ?? ''}\n${body.trimEnd()}\n${fence}`,
        'markdown',
      )
    }
    if (node.type !== 'mdxJsxFlowElement') return
    const prop = (name: string) => {
      for (const a of node.attributes) {
        if (a.type === 'mdxJsxAttribute' && a.name === name && typeof a.value === 'string') return a.value
      }
      return ''
    }
    replaceSource(
      file,
      node,
      (s) => {
        const body = s.inner(node).trim()
        switch (node.name) {
          case 'Card':
            return `- [${prop('title')}](${absoluteUrl(prop('href'))}) ${prop('description')}`
          case 'Tabs':
            return node.children.map((child) => s.stringify(child)).join('\n\n')
          case 'Tab':
            return `**${prop('value')}**\n\n${body}`
          case 'Accordion':
            return `**${prop('title')}**\n\n${body}`
          case 'Callout':
            return `> **${prop('type') === 'warn' ? 'Warning' : 'Note'}** ${body.replaceAll('\n', '\n> ')}`
          default:
            return body
        }
      },
      'markdown',
    )
  })
}
