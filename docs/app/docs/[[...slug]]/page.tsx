import { getPageImage, getPageMarkdownUrl, source } from '@/lib/source'
import {
  DocsBody,
  DocsDescription,
  DocsPage,
  DocsTitle,
  MarkdownCopyButton,
  ViewOptionsPopover,
} from 'fumadocs-ui/layouts/notebook/page'
import type { ComponentProps } from 'react'
import Link from 'fumadocs-core/link'
import { absoluteUrl, withBasePath } from '@/lib/url'
import { notFound } from 'next/navigation'
import { getMDXComponents } from '@/components/mdx'
import type { Metadata } from 'next'
import { createRelativeLink } from 'fumadocs-ui/mdx'
import { gitConfig } from '@/lib/shared'

// These files have no Next.js route payload. Client navigation requests
// a second .txt suffix and can render a 404 even though the file exists.
function DocsLink({ href, ...props }: ComponentProps<'a'>) {
  if (href?.startsWith('/') && /\.(txt|json|md)$/.test(href)) {
    const type = href.endsWith('.json')
      ? 'application/json'
      : href.endsWith('.md')
        ? 'text/markdown'
        : 'text/plain'
    return <a {...props} href={withBasePath(href)} type={type} />
  }
  return <Link href={href} {...props} />
}

export default async function Page(props: PageProps<'/docs/[[...slug]]'>) {
  const params = await props.params
  const page = source.getPage(params.slug)
  if (!page) notFound()

  const MDX = page.data.body
  const markdownUrl = getPageMarkdownUrl(page).url

  return (
    <DocsPage toc={page.data.toc} full={page.data.full}>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <DocsTitle className="text-3xl font-medium tracking-[-0.04em]">{page.data.title}</DocsTitle>
        <div className="flex items-center gap-1">
          <MarkdownCopyButton markdownUrl={markdownUrl} />
          <ViewOptionsPopover
            pageUrl={absoluteUrl(page.url)}
            markdownUrl={markdownUrl}
            githubUrl={`https://github.com/${gitConfig.user}/${gitConfig.repo}/blob/${gitConfig.branch}/docs/content/docs/${page.path}`}
          />
        </div>
      </div>
      <DocsDescription className="mb-0 text-base">{page.data.description}</DocsDescription>
      <DocsBody>
        <MDX
          components={getMDXComponents({
            a: createRelativeLink(source, page, DocsLink),
          })}
        />
      </DocsBody>
    </DocsPage>
  )
}

export async function generateStaticParams() {
  return source.generateParams()
}

export async function generateMetadata(props: PageProps<'/docs/[[...slug]]'>): Promise<Metadata> {
  const params = await props.params
  const page = source.getPage(params.slug)
  if (!page) notFound()

  return {
    title: page.data.title,
    description: page.data.description,
    openGraph: {
      images: getPageImage(page).url,
    },
  }
}
