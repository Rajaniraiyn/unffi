import { GeistSans } from 'geist/font/sans'
import { GeistMono } from 'geist/font/mono'
import { siteUrl } from '@/lib/shared'
import { Provider } from '@/components/provider'
import 'fumadocs-twoslash/twoslash.css'
import './global.css'

export const metadata = { metadataBase: new URL(siteUrl) }
export default function Layout({ children }: LayoutProps<'/'>) {
  return (
    <html className={`${GeistSans.variable} ${GeistMono.variable}`} lang="en" suppressHydrationWarning>
      <body className="flex flex-col min-h-screen">
        <Provider>{children}</Provider>
      </body>
    </html>
  )
}
