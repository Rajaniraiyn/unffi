'use client'
import { bindWasm, t } from 'unffi/wasm'
import { useState, useEffect } from 'react'
import { Check, Copy, Search } from 'lucide-react'
import Link from 'next/link'
import bindings from '@/lib/bindings.generated.json'

const platforms = { linux: 'Linux', macos: 'macOS', windows: 'Windows', portable: 'Cross-platform' } as const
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

function bind(exports: WebAssembly.Exports) {
  return bindWasm(exports, { add: { args: [t.i32, t.i32], returns: t.i32 } })
}

export function Preview({ bytes }: { bytes: number[] }) {
  const [lib, setLib] = useState<ReturnType<typeof bind>>()
  const [failed, setFailed] = useState(false)
  const [args, setArgs] = useState(['20', '22'])
  useEffect(() => {
    try {
      const module = new WebAssembly.Module(Uint8Array.from(bytes))
      const handle = bind(new WebAssembly.Instance(module).exports)
      setLib(handle)
      return () => handle[Symbol.dispose]()
    } catch {
      setFailed(true)
    }
  }, [bytes])
  if (failed) return <p className="preview">WebAssembly preview unavailable</p>
  function input(index: number) {
    return (
      <input
        aria-label={index === 0 ? 'First argument' : 'Second argument'}
        type="number"
        min={-999}
        max={999}
        value={args[index]}
        onChange={(e) => setArgs(args.map((v, i) => (index === i ? e.target.value : v)))}
      />
    )
  }
  const valid = args.every((v) => v !== '' && Number.isInteger(+v) && Math.abs(+v) <= 999)
  return (
    <div className="preview">
      <div className="expression">
        <code>
          add({input(0)}, {input(1)})
        </code>
        <span aria-hidden="true">→</span>
        <output aria-label="Result">{valid && lib ? lib.symbols.add(+args[0], +args[1]) : '…'}</output>
      </div>
      <span>{valid ? 'Edit the inputs · WebAssembly preview' : 'Use integers from −999 to 999'}</span>
    </div>
  )
}

const catalog = bindings.map((binding) => ({
  ...binding,
  search: [binding.name, binding.library, binding.platform, binding.result, ...binding.args]
    .join(' ')
    .toLowerCase(),
}))
const unique = new Set(bindings.map((b) => b.name)).size
const libraries = [...new Set(bindings.map((b) => b.library))].sort()
const pageSize = 8
function matchesPlatform(platform: string, target: string) {
  return !platform || target === platform || target === 'portable'
}

export function BindingBrowser() {
  const [query, setQuery] = useState('')
  const [platform, setPlatform] = useState('')
  const [library, setLibrary] = useState('')
  const [limit, setLimit] = useState(pageSize)
  const terms = query.trim().toLowerCase().split(/\s+/)
  const rows = catalog.filter(
    (b) =>
      matchesPlatform(platform, b.platform) &&
      (!library || b.library === library) &&
      terms.every((term) => b.search.includes(term)),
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
        {unique} functions in {libraries.length} libraries, including{' '}
        <Link className="underline underline-offset-4" href="/docs/native-libraries">
          optional libraries
        </Link>
        .
      </p>
      <div className="filters">
        <label>
          <Search size={18} />
          <input
            type="search"
            value={query}
            aria-label="Search bindings"
            placeholder="Search by name, library or type"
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
            .filter((name) =>
              bindings.some((b) => matchesPlatform(platform, b.platform) && b.library === name),
            )
            .map((name) => (
              <option key={name}>{name}</option>
            ))}
        </select>
      </div>
      <div className="binding-table" role="table" aria-label="Native bindings">
        <div className="binding-row table-head" role="row">
          <span role="columnheader">Function</span>
          <span role="columnheader">Library</span>
          <span role="columnheader">Platform</span>
          <span role="columnheader" className="sr-only">
            Import
          </span>
        </div>
        {rows.slice(0, limit).map((b) => {
          const path = b.module
          const snippet = `import { ${b.name} } from '${path}'`
          return (
            <div className="binding-row" role="row" key={path + '/' + b.name}>
              <code role="cell">
                <b>{b.name}</b>({b.args.join(', ')}) → {b.result}
              </code>
              <div role="cell">
                <Link
                  href={
                    b.platform === 'portable'
                      ? '/docs/native-libraries'
                      : '/docs/system-libraries/' + b.platform
                  }
                >
                  {b.library}
                </Link>
              </div>
              <span role="cell">{platforms[b.platform as keyof typeof platforms]}</span>
              <div role="cell">
                <CopyButton text={snippet} label={'Copy import for ' + b.name} />
              </div>
            </div>
          )
        })}
        {!rows.length && (
          <div className="no-results" role="row">
            <div role="cell" aria-colspan={4}>
              No matching bindings.{' '}
              <button type="button" onClick={reset}>
                Clear filters
              </button>
            </div>
          </div>
        )}
      </div>
      <div className="results">
        <span aria-live="polite">
          {Math.min(limit, rows.length)} of {rows.length} bindings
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
