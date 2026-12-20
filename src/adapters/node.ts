import { CallbackRegistry } from './callbacks.js'
import type { SymbolsSchema, InferLibrary } from '../define.js'
import type { CCallback, CType, CTypeKind } from '../types.js'
import { libraryExtensions, resolveLibraryPathSync } from '../paths.js'
import { dlopen as koffiDlopen, t as koffiT, type KoffiT } from './koffi.js'
import { dlopen as napiDlopen } from './napi.js'
import { runtimeHint } from './hints.js'

export type { CType, CCallback, CTypeKind, Ptr, InferCType, InferTuple, CoreT } from '../types.js'
export { defineSchema, pickSymbols } from '../types.js'
export type { InferArgs, InferResult, SymbolDef, SymbolsSchema, InferSymbolFn } from '../define.js'
export type { InferLibrary, KoffiT }

export const NODE_FFI_MIN_VERSION = '26.3.0'
/** @deprecated This is the minimum supported version. The API remains experimental. */
export const NODE_FFI_STABLE_VERSION = NODE_FFI_MIN_VERSION
export const t: KoffiT = koffiT

type NodeFFIModule = typeof import('node:ffi')
type NodeFFIDynamicLibrary = import('node:ffi').DynamicLibrary
type NodeFFISignature = import('node:ffi').FunctionSignature
type NativeType = import('node:ffi').ReturnType

const [major = 0, minor = 0] = process.versions.node.split('.').map(Number)
const nodeFfi = major > 26 || (major === 26 && minor >= 3)
  ? process.getBuiltinModule('node:ffi')
  : undefined

const coreNodeFfiTypes: Record<CTypeKind, NativeType> = {
  void:     'void',
  bool:     'bool',
  i8:       'i8',      i16: 'i16',   i32: 'i32',   i64: 'i64',
  u8:       'u8',      u16: 'u16',   u32: 'u32',   u64: 'u64',
  f32:      'f32',     f64: 'f64',
  cstring:  'string',
  pointer:  'pointer',
  buffer:   'buffer',
  function: 'function',
}

function nodeFfiTypeFor(kind: CTypeKind): NativeType {
  const mapped = coreNodeFfiTypes[kind]
  if (mapped !== undefined) return mapped
  throw new Error(`[unffi/node] Unsupported FFI type "${kind}". ${runtimeHint(kind, 'node')}`)
}

function argumentType(type: CType<unknown>) {
  const kind = nodeFfiTypeFor(type.kind)
  if (kind === 'void') throw new TypeError('[unffi/node] void is only valid as a return type')
  return kind
}

function needsKoffi(type: CType<unknown>): boolean {
  if (type.kind !== 'function') return type.kind.startsWith('koffi:')
  const cb = type as CCallback<readonly CType<unknown>[], CType<unknown>>
  return cb.argTypes.some(needsKoffi) || needsKoffi(cb.returnType)
}

type CallbackDef = { i: number; cb: CCallback<readonly CType<unknown>[], CType<unknown>> }

function nativeDlopen<const S extends SymbolsSchema>(ffi: NodeFFIModule, path: string, schema: S): InferLibrary<S> {
  const ffiSchema: Record<string, NodeFFISignature> = {}
  const callbackDefs: Record<string, CallbackDef[]> = {}

  for (const [name, def] of Object.entries(schema)) {
    ffiSchema[name] = {
      arguments: def.args.map(argumentType),
      return:     nodeFfiTypeFor(def.returns.kind),
    }
    const cbs = def.args
      .map((a: CType<unknown>, i: number) =>
        a.kind === 'function' ? { i, cb: a as CCallback<readonly CType<unknown>[], CType<unknown>> } : null,
      )
      .filter((x): x is CallbackDef => x !== null)
    if (cbs.length > 0) callbackDefs[name] = cbs
  }

  const { lib, functions } = ffi.dlopen(path, ffiSchema)
  const callbacks = new CallbackRegistry<bigint>()
  const symbols: Record<string, (...args: unknown[]) => unknown> = {}

  for (const [name, def] of Object.entries(schema)) {
    const rawFn = functions[name]
    if (!rawFn) throw new Error(`[unffi/node] symbol "${name}" not found in ${path}`)
    const cbs = callbackDefs[name]
    const returnsCstring = def.returns.kind === 'cstring'
    const returnsBool = def.returns.kind === 'bool'
    const needsWrap = returnsCstring || returnsBool

    function convertResult(r: unknown): unknown {
      if (returnsCstring) return decodeCString(ffi, r as bigint)
      if (returnsBool) return Boolean(r)
      return r
    }

    const invoke = cbs || needsWrap
      ? (...args: unknown[]) => convertResult(rawFn(...(cbs ? wrapCallbacks(ffi, lib, args, cbs, callbacks) : args)))
      : rawFn
    symbols[name] = def.async
      ? (...args: unknown[]) => Promise.resolve().then(() => invoke(...args))
      : invoke
  }

  let closed = false
  function close() {
    if (closed) return  // idempotent: safe to call after `using` already disposed
    closed = true
    callbacks.close(handle => lib.unregisterCallback(handle))
    lib.close()
  }

  return {
    symbols: symbols as InferLibrary<S>['symbols'],
    close,
    [Symbol.dispose]: close,
    [Symbol.asyncDispose]() { return Promise.resolve(close()) },
  }
}

function decodeCString(ffi: NodeFFIModule, ptr: bigint): string | null {
  if (ptr === 0n) return null
  return ffi.toString(ptr)
}

function wrapCallbacks(
  ffi: NodeFFIModule,
  lib: NodeFFIDynamicLibrary,
  args: unknown[],
  defs: CallbackDef[],
  callbacks: CallbackRegistry<bigint>,
): unknown[] {
  const wrapped = args
  for (const { i, cb } of defs) {
    const userFn = args[i] as (...a: unknown[]) => unknown
    const cache = callbacks.forType(cb)
    const existing = cache.get(userFn)
    if (existing !== undefined) {
      wrapped[i] = existing
      continue
    }
    const cbCstrIdx = cb.argTypes
      .map((a: CType<unknown>, j: number) => (a.kind === 'cstring' ? j : -1))
      .filter((j: number) => j !== -1)

    const wrappedFn = cbCstrIdx.length === 0
      ? userFn
      : (...cbArgs: unknown[]) => {
          for (const j of cbCstrIdx) {
            const p = cbArgs[j] as bigint
            cbArgs[j] = p === 0n ? null : ffi.toString(p)
          }
          return userFn(...cbArgs)
        }

    const handle = lib.registerCallback(
      {
        arguments: cb.argTypes.map(argumentType),
        return:     nodeFfiTypeFor(cb.returnType.kind),
      },
      wrappedFn as (...args: unknown[]) => number | bigint | void,
    )
    cache.set(userFn, handle)
    wrapped[i] = handle
  }
  return wrapped
}

export function dlopen<const S extends SymbolsSchema>(path: string, schema: S): InferLibrary<S> {
  const resolvedPath = resolveLibraryPathSync(path, { extensions: [...libraryExtensions(), '.node'] })
  if (resolvedPath.endsWith('.node')) return napiDlopen(resolvedPath, schema)
  if (nodeFfi && !Object.values(schema).some(def => def.args.some(needsKoffi) || needsKoffi(def.returns))) {
    return nativeDlopen(nodeFfi, resolvedPath, schema)
  }
  return koffiDlopen(resolvedPath, schema)
}
