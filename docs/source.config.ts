import { remarkMarkdown } from './lib/markdown'
import { defineConfig } from 'fumadocs-mdx/config'
import { transformerTwoslash } from 'fumadocs-twoslash'

export default defineConfig({
  mdxOptions: {
    remarkPlugins: [remarkMarkdown],
    rehypeCodeOptions: {
      themes: {
        light: 'github-light',
        dark: 'github-dark',
      },
      transformers: [transformerTwoslash()],
    },
  },
})
