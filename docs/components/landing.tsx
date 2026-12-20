'use client'
import { useState } from 'react'
import { Check, Copy, Search, Terminal } from 'lucide-react'
import Link from 'next/link'
import bindings from '@/lib/bindings.generated.json'

const platforms = { linux: 'Linux', macos: 'macOS', windows: 'Windows' } as const
const examples = [
  { os: 'linux', library: 'libm', open: 'openLibm', call: 'hypot(3, 4)', result: 5 },
  { os: 'macos', library: 'libSystem', open: 'openLibSystem', call: "strlen('hello')", result: '5n' },
  { os: 'windows', library: 'kernel32', open: 'openKernel32', call: "lstrlenA('hello')", result: 5 },
] as const
const installs = {
  bun: 'bun add unffi',
  npm: 'npm install unffi',
  pnpm: 'pnpm add unffi',
  deno: 'deno add npm:unffi',
}

function CopyButton({ text, label }: { text: string; label: string }) {
  const [status, setStatus] = useState('')
  async function copy() {
    try {
      await navigator.clipboard.writeText(text)
      setStatus('Copied')
    } catch {
      setStatus('Clipboard unavailable')
    }
    setTimeout(() => setStatus(''), 1800)
  }
  return (
    <button type="button" className="copy" onClick={copy} aria-label={label} title={label}>
      {status === 'Copied' ? <Check size={16} /> : <Copy size={16} />}
      <span role="status">{status}</span>
    </button>
  )
}

export function Install() {
  const [manager, setManager] = useState<keyof typeof installs>('bun')
  return (
    <div className="install">
      <select
        aria-label="Package manager"
        value={manager}
        onChange={(event) => setManager(event.target.value as keyof typeof installs)}
      >
        {Object.keys(installs).map((name) => (
          <option key={name}>{name}</option>
        ))}
      </select>
      <code>{installs[manager]}</code>
      <CopyButton label="Copy install command" text={installs[manager]} />
    </div>
  )
}

export function Example() {
  const [example, setExample] = useState<(typeof examples)[number]>(examples[0])
  const { os, library, open, call, result } = example
  const moduleName = 'unffi/' + os + '/' + library
  const code = `import { ${open} } from '${moduleName}'

await using lib = await ${open}()
const value = lib.symbols.${call}

console.log(value)`
  return (
    <div className="sample">
      <div className="sample-tabs" role="group" aria-label="Example platform">
        {examples.map((item) => (
          <button type="button" key={item.os} aria-pressed={os === item.os} onClick={() => setExample(item)}>
            {platforms[item.os]}
          </button>
        ))}
        <CopyButton text={code} label="Copy TypeScript example" />
      </div>
      <pre tabIndex={0}>
        <code>
          <b>import</b>
          {' { '}
          <i>{open}</i>
          {' } '}
          <b>from</b>
          {'\n  '}
          <strong>'{moduleName}'</strong>
          {'\n\n'}
          <b>await using</b>
          {' lib = '}
          <b>await</b> <i>{open}</i>
          {'()\n'}
          <b>const</b>
          {' value = lib.symbols.'}
          <i>{call}</i>
          {'\n\n'}
          console.<i>log</i>(value)
        </code>
      </pre>
      <div className="output">
        <Terminal size={16} /> Output <code aria-live="polite">{result}</code>
        <span>TypeScript</span>
      </div>
    </div>
  )
}

const unique = new Set(bindings.map((b) => b.name)).size
const libraries = [...new Set(bindings.map((b) => b.library))].sort()
const pageSize = 8

export function BindingBrowser() {
  const [query, setQuery] = useState('')
  const [platform, setPlatform] = useState('')
  const [library, setLibrary] = useState('')
  const [limit, setLimit] = useState(pageSize)
  const terms = query.trim().toLowerCase().split(/\s+/)
  const rows = bindings.filter(
    (b) =>
      (!platform || b.platform === platform) &&
      (!library || b.library === library) &&
      terms.every((term) =>
        [b.name, b.library, b.platform, b.result, ...b.args].join(' ').toLowerCase().includes(term),
      ),
  )
  function reset() {
    setQuery('')
    setPlatform('')
    setLibrary('')
    setLimit(pageSize)
  }
  return (
    <>
      <p>
        {unique} functions across {libraries.length} libraries. Copy an import to use a binding in your
        project.
      </p>
      <div className="filters">
        <label>
          <Search size={18} />
          <input
            type="search"
            value={query}
            aria-label="Search bindings"
            placeholder="Search functions, libraries or types"
            onChange={(e) => {
              setQuery(e.target.value)
              setLimit(pageSize)
            }}
          />
        </label>
        <select
          aria-label="Platform"
          value={platform}
          onChange={(e) => {
            setPlatform(e.target.value)
            setLibrary('')
            setLimit(pageSize)
          }}
        >
          <option value="">All platforms</option>
          {Object.entries(platforms).map(([id, name]) => (
            <option key={id} value={id}>
              {name}
            </option>
          ))}
        </select>
        <select
          aria-label="Library"
          value={library}
          onChange={(e) => {
            setLibrary(e.target.value)
            setLimit(pageSize)
          }}
        >
          <option value="">All libraries</option>
          {libraries
            .filter(
              (name) => !platform || bindings.some((b) => b.platform === platform && b.library === name),
            )
            .map((name) => (
              <option key={name}>{name}</option>
            ))}
        </select>
      </div>
      <div className="binding-table">
        <div className="binding-row table-head">
          <span>Function</span>
          <span>Library</span>
          <span>Platform</span>
          <span />
        </div>
        {rows.slice(0, limit).map((b) => {
          const path = 'unffi/' + b.platform + '/' + b.library
          const snippet = `import { ${b.opener} } from '${path}'\n\nawait using lib = await ${b.opener}()\nconst { ${b.name} } = lib.symbols`
          return (
            <div className="binding-row" key={path + '/' + b.name}>
              <code>
                <b>{b.name}</b>({b.args.join(', ')}) → {b.result}
              </code>
              <Link href={'/docs/system-libraries/' + b.platform}>{b.library}</Link>
              <span>{platforms[b.platform as keyof typeof platforms]}</span>
              <CopyButton text={snippet} label={'Copy import for ' + b.name} />
            </div>
          )
        })}
        {!rows.length && (
          <div className="no-results">
            No matching bindings.{' '}
            <button type="button" onClick={reset}>
              Clear filters
            </button>
          </div>
        )}
      </div>
      <div className="results">
        <span aria-live="polite">
          {Math.min(limit, rows.length)} of {rows.length} platform bindings
        </span>
        {limit < rows.length && (
          <button type="button" onClick={() => setLimit(limit + pageSize)}>
            Show more ↓
          </button>
        )}
        {limit >= rows.length && limit > pageSize && (
          <a href="#bindings" onClick={() => setLimit(pageSize)}>
            Show fewer ↑
          </a>
        )}
      </div>
    </>
  )
}
