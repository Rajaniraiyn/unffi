import { ArrowRight, Braces, FileCode2, Globe } from 'lucide-react'
import Link from 'next/link'
import {
  CodeBlockTab,
  CodeBlockTabs,
  CodeBlockTabsList,
  CodeBlockTabsTrigger,
} from 'fumadocs-ui/components/codeblock'
import { ServerCodeBlock } from 'fumadocs-ui/components/codeblock.rsc'
import { BindingBrowser, Install } from '@/components/landing'
import './home.css'

export const metadata = {
  title: 'UnFFI | Native libraries in TypeScript',
  description:
    'Call C functions from Bun, Deno and Node.js. Import C headers or use the built-in system bindings.',
}

const examples = {
  'math.c': `import { open } from './math.c' with { type: 'ffi' }

using math = open()
console.log(math.symbols.add(20, 22)) // 42`,
  Linux: `import { openLibm } from 'unffi/linux/libm'

await using lib = await openLibm()
console.log(lib.symbols.hypot(3, 4)) // 5`,
  macOS: `import { openLibSystem } from 'unffi/macos/libSystem'

await using lib = await openLibSystem()
console.log(lib.symbols.strlen('hello')) // 5n`,
  Windows: `import { openKernel32 } from 'unffi/windows/kernel32'

await using lib = await openKernel32()
console.log(lib.symbols.lstrlenA('hello')) // 5`,
}

const guides = [
  [FileCode2, 'Import a header', 'Generate bindings at build time.', 'binding-generation'],
  [Braces, 'Define a schema', 'Type a function from a shared library.', 'schema'],
  [Globe, 'Use WebAssembly', 'Call scalar exports in a browser.', 'runtimes/wasm'],
] as const

export default function HomePage() {
  return (
    <main className="landing">
      <section className="hero">
        <p className="platforms">
          Bun <span>/</span> Deno <span>/</span> Node.js
        </p>
        <h1>
          Native libraries
          <br />
          in TypeScript
        </h1>
        <p className="lead">
          Import C headers or call system functions directly.
          <br className="hidden sm:block" /> Get typed arguments and return values in your editor.
        </p>
        <div className="hero-links">
          <Link className="primary" href="/docs/getting-started">
            Get started <ArrowRight size={15} />
          </Link>
          <Install />
        </div>
        <CodeBlockTabs className="sample" defaultValue="math.c">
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
              <Link
                className="example-link"
                href={
                  label === 'math.c'
                    ? '/docs/binding-generation'
                    : '/docs/system-libraries/' + label.toLowerCase()
                }
              >
                {label === 'math.c' ? 'Build with the Bun plugin' : label + ' libraries'}{' '}
                <ArrowRight size={14} />
              </Link>
            </CodeBlockTab>
          ))}
        </CodeBlockTabs>
      </section>
      <section className="catalog" id="bindings">
        <h2>System bindings</h2>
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
