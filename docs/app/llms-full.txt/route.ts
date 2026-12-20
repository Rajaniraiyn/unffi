import { getLLMText, guidePages } from '@/lib/source'
import { absoluteUrl } from '@/lib/url'

export const dynamic = 'force-static'

export async function GET() {
  const pages = await Promise.all(guidePages().map(getLLMText))
  const intro = `# UnFFI

Typed native bindings for Bun, Deno and Node.js.

[Guide index](${absoluteUrl('/llms.txt')}) · [Binding catalog](${absoluteUrl('/bindings.json')})\n`
  return new Response([intro, ...pages].join('\n---\n\n'), {
    headers: { 'Content-Type': 'text/plain; charset=utf-8' },
  })
}
