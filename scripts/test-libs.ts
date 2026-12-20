import { execFileSync } from 'node:child_process'
import { library } from './conda.js'

process.env.UNFFI_ZSTD_PATH ||= library('zstd', 'libzstd.so.1')
process.env.UNFFI_LZ4_PATH ||= library('lz4-c', 'liblz4.so.1')
process.env.UNFFI_BROTLIENC_PATH ||= library('libbrotlienc', 'libbrotlienc.so.1')
process.env.UNFFI_BROTLIDEC_PATH ||= library('libbrotlidec', 'libbrotlidec.so.1')
process.env.UNFFI_LIBUV_PATH ||= library('libuv', 'libuv.so.1')

const script = 'tests/smoke/libs.mjs'
const options = { stdio: 'inherit' } as const
execFileSync('bun', [script], options)
execFileSync('node', [script], options)
execFileSync('node', ['--no-experimental-ffi', script], options)
execFileSync('deno', ['run', '--allow-ffi', '--allow-env', '--allow-read', script], options)
