import { ArrowRight, Braces, FileCode2, Orbit } from 'lucide-react'
import Link from 'next/link'
import { BindingBrowser, Example, Install } from '@/components/landing'
import './home.css'

export const metadata = {
  title: 'UnFFI | Call native code from TypeScript',
  description:
    'Use typed C bindings in Bun, Deno and Node.js. Search native functions by platform or generate bindings from a header.',
}

const guides = [
  [Braces, 'Define a schema', 'Match C arguments and return types to TypeScript.', 'schema'],
  [FileCode2, 'Start from a header', 'Generate bindings from a local .h or .hpp file.', 'binding-generation'],
  [Orbit, 'Run in the browser', 'Compile C to WebAssembly and bind its exports.', 'runtimes/wasm'],
] as const

export default function HomePage() {
  return (
    <main className="landing">
      <section className="intro">
        <div className="home-width hero">
          <div>
            <div className="eyebrow">
              <span /> Bun / Deno / Node.js
            </div>
            <h1>
              Call native code
              <br />
              from <em>TypeScript.</em>
            </h1>
            <p>Describe a C function once. Get typed arguments and return values wherever you call it.</p>
            <Install />
            <div className="hero-links">
              <Link className="primary" href="/docs/getting-started">
                Get started <ArrowRight size={17} />
              </Link>
              <a href="#bindings">Explore bindings ↓</a>
            </div>
          </div>
          <Example />
        </div>
      </section>
      <section className="home-width catalog" id="bindings">
        <h2>System bindings</h2>
        <BindingBrowser />
      </section>
      <div className="home-width guide-links">
        {guides.map(([Icon, title, text, url]) => (
          <Link key={url} href={'/docs/' + url}>
            <Icon size={23} />
            <h3>
              {title} <ArrowRight size={16} />
            </h3>
            <p>{text}</p>
          </Link>
        ))}
      </div>
    </main>
  )
}
