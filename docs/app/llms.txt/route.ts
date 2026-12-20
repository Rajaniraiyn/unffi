import { getPageMarkdownUrl, guidePages } from '@/lib/source'
import { siteUrl } from '@/lib/shared'
import { absoluteUrl } from '@/lib/url'

export const dynamic = 'force-static'

export function GET() {
  const guides = guidePages().map((page) => {
    const url = new URL(getPageMarkdownUrl(page).url, siteUrl)
    return `- [${page.data.title}](${url})${page.data.description ? ': ' + page.data.description : ''}`
  })
  return new Response(
    [
      '# UnFFI',
      '',
      '> Typed native bindings for Bun, Deno and Node.js.',
      '',
      '## Guides',
      '',
      ...guides,
      '',
      '## Resources',
      '',
      `- [All guides](${absoluteUrl('/llms-full.txt')}): Complete Markdown in reading order.`,
      `- [Binding catalog](${absoluteUrl('/bindings.json')}): Import paths, argument types and return types.`,
      '- [Agent instructions](https://raw.githubusercontent.com/Rajaniraiyn/unffi/main/skills/unffi/SKILL.md)',
      '',
    ].join('\n'),
    { headers: { 'Content-Type': 'text/plain; charset=utf-8' } },
  )
}
