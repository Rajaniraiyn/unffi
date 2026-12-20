import { getPageMarkdownUrl, source } from '@/lib/source'
import { siteUrl } from '@/lib/shared'
import { absoluteUrl } from '@/lib/url'

export const revalidate = false

export function GET() {
  const guides = source.getPages().map((page) => {
    const url = new URL(getPageMarkdownUrl(page).url, siteUrl)
    return `- [${page.data.title}](${url}): ${page.data.description ?? ''}`
  })
  return new Response(
    [
      '# UnFFI',
      '',
      '- [Agent skill](https://github.com/Rajaniraiyn/unffi/tree/main/skills/unffi)',
      `- [Native binding catalog](${absoluteUrl('/bindings.json')}): JSON signatures by platform and library.`,
      `- [All guides](${absoluteUrl('/llms-full.txt')})`,
      '',
      '## Guides',
      '',
      ...guides,
      '',
    ].join('\n'),
    { headers: { 'Content-Type': 'text/plain; charset=utf-8' } },
  )
}
