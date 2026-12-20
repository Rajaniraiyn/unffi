import type { CType, InferCType, InferTuple } from './types.js'

export interface SymbolDef {
  readonly args: readonly CType<unknown>[]
  readonly returns: CType<unknown>
  readonly async?: boolean
}

export type SymbolsSchema = Record<string, SymbolDef>

type MaybeAsync<Flag, Result> = Flag extends true ? Promise<Result> : Result

export type InferArgs<S extends SymbolDef> = InferTuple<S['args']>
export type InferResult<S extends SymbolDef> = MaybeAsync<S['async'], InferCType<S['returns']>>

export type InferSymbolFn<S extends SymbolDef> = (...args: InferArgs<S>) => InferResult<S>

export type InferLibrary<S extends SymbolsSchema> = {
  readonly symbols: { readonly [K in keyof S]: InferSymbolFn<S[K]> }
  close(): void
  [Symbol.dispose](): void
  [Symbol.asyncDispose](): Promise<void>
}

/** Preserve tuple and literal inference for schemas defined outside dlopen. */
export function defineSchema<const S extends SymbolsSchema>(schema: S): S {
  return schema
}

/** Bind only the symbols a caller uses, preserving their exact signatures. */
export function pickSymbols<S extends SymbolsSchema, const K extends keyof S & string>(
  schema: S,
  ...names: K[]
): Pick<S, K> {
  return Object.fromEntries(
    names.map((name) => {
      if (!Object.hasOwn(schema, name)) throw new TypeError(`[unffi] Unknown symbol "${name}"`)
      return [name, schema[name]]
    }),
  ) as Pick<S, K>
}
