import { readFileSync } from 'node:fs'
import { ArrowRight, Braces, FileCode2, Globe } from 'lucide-react'
import Link from 'next/link'
import {
  CodeBlockTab,
  CodeBlockTabs,
  CodeBlockTabsList,
  CodeBlockTabsTrigger,
} from 'fumadocs-ui/components/codeblock'
import { ServerCodeBlock } from 'fumadocs-ui/components/codeblock.rsc'
import { BindingBrowser, Install, Preview } from '@/components/landing'
import './home.css'

export const metadata = {
  title: 'UnFFI | Native libraries in TypeScript',
  description:
    'Call C functions from Bun, Deno and Node.js. Import C headers or use the built-in system bindings.',
}

const examples = {
  Linux: `import { hypot } from 'unffi/system/linux/libm'

console.log(hypot(3, 4)) // 5`,
  macOS: `import { strlen } from 'unffi/system/macos/libSystem'

console.log(strlen('hello')) // 5n`,
  Windows: `import { lstrlenA } from 'unffi/system/windows/kernel32'

console.log(lstrlenA('hello')) // 5`,
}

const guides = [
  [FileCode2, 'Import a header', 'Generate bindings at build time.', 'binding-generation'],
  [Braces, 'Define a schema', 'Type a function from a shared library.', 'schema'],
  [Globe, 'Use WebAssembly', 'Call scalar exports in a browser.', 'runtimes/wasm'],
] as const

const source = readFileSync('example/math.c', 'utf8').trim()
const usage = `import { add } from './math.c' with { type: 'ffi' }

console.log(add(20, 22)) // 42`

export default function HomePage() {
  return (
    <main className="landing">
      <section className="hero">
        <h1>Import C in TypeScript</h1>
        <p className="lead">
          Call native functions on Bun, Deno and Node.js.
          <br className="hidden sm:block" /> Get types and autocomplete from your C declarations.
        </p>
        <div className="hero-links">
          <Link className="primary" href="/docs/binding-generation">
            Import a C file <ArrowRight size={15} />
          </Link>
          <Install />
        </div>
        <div className="workspace">
          <div className="editor">
            <ServerCodeBlock codeblock={{ title: 'math.c' }} lang="c" code={source} />
            <ServerCodeBlock codeblock={{ title: 'main.ts' }} lang="ts" code={usage} />
          </div>
          <Preview bytes={Array.from(readFileSync('example/math.wasm'))} />
        </div>
      </section>
      <section className="catalog" id="bindings">
        <div className="catalog-intro">
          <div>
            <h2>System libraries</h2>
            <p>Import a built-in function for your platform. No compiler required.</p>
            <Link className="example-link" href="/docs/getting-started">
              Get started <ArrowRight size={14} />
            </Link>
          </div>
          <CodeBlockTabs className="sample" defaultValue="Linux">
            <CodeBlockTabsList aria-label="TypeScript examples">
              {Object.keys(examples).map((label) => (
                <CodeBlockTabsTrigger key={label} value={label}>
                  {label}
                </CodeBlockTabsTrigger>
              ))}
            </CodeBlockTabsList>
            {Object.entries(examples).map(([label, code]) => (
              <CodeBlockTab value={label} key={label}>
                <ServerCodeBlock lang="ts" code={code} />
              </CodeBlockTab>
            ))}
          </CodeBlockTabs>
        </div>
        <h2 className="browse-title">Find a function</h2>
        <BindingBrowser />
      </section>
      <nav className="guide-links" aria-label="Guides">
        {guides.map(([Icon, title, text, url]) => (
          <Link key={url} href={'/docs/' + url}>
            <Icon size={20} strokeWidth={1.6} />
            <h3>
              {title} <ArrowRight size={15} />
            </h3>
            <p>{text}</p>
          </Link>
        ))}
      </nav>
    </main>
  )
}
