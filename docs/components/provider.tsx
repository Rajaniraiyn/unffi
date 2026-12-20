'use client'
import { RootProvider } from 'fumadocs-ui/provider/next'
import type { SharedProps } from 'fumadocs-ui/components/dialog/search'
import { lazy, type ReactNode } from 'react'

const StaticSearch = lazy(() => import('@/components/search'))

function SearchDialog(props: SharedProps) {
  return props.open ? <StaticSearch {...props} /> : null
}

export function Provider({ children }: { children: ReactNode }) {
  return <RootProvider search={{ SearchDialog }}>{children}</RootProvider>
}
