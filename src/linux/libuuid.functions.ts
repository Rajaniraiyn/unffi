import { moduleSymbols } from '../binding.js'
import { openLibuuid } from './libuuid.js'

export const {
  uuid_clear,
  uuid_compare,
  uuid_copy,
  uuid_generate,
  uuid_generate_random,
  uuid_is_null,
  uuid_parse,
  uuid_type,
  uuid_unparse,
  uuid_unparse_lower,
  uuid_unparse_upper,
  uuid_variant,
} = moduleSymbols(await openLibuuid())
