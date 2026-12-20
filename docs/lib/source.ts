import { flattenTree } from 'fumadocs-core/page-tree'
import { defineDocs } from 'fumadocs-mdx/macro'
import { loader } from 'fumadocs-core/source'
import { docsContentRoute, docsImageRoute, docsRoute } from './shared'
import { absoluteUrl, withBasePath } from './url'

const docs = defineDocs({
  dir: 'content/docs',
  docs: { async: false, postprocess: { includeProcessedMarkdown: { headingIds: false, output: 'string' } } },
})
export const source = loader({
  baseUrl: docsRoute,
  source: docs.toFumadocsSource(),
  plugins: [],
})

export function getPageImage(page: (typeof source)['$inferPage']) {
  const segments = [...page.slugs, 'image.png']

  return {
    segments,
    url: `${docsImageRoute}/${segments.join('/')}`,
  }
}

export function getPageMarkdownUrl(page: (typeof source)['$inferPage']) {
  const segments = [...page.slugs, 'content.md']

  return {
    segments,
    url: withBasePath(`${docsContentRoute}/${segments.join('/')}`),
  }
}

// Follow the sidebar rather than filesystem order for both text endpoints.
export function guidePages() {
  return flattenTree(source.getPageTree().children).flatMap((node) => source.getNodePage(node) ?? [])
}

export async function getLLMText(page: (typeof source)['$inferPage']) {
  const processed = await page.data.getText('processed')
  return `# ${page.data.title}

<${absoluteUrl(page.url)}>

${processed.trim()}
`
}
