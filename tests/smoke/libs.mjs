import assert from 'node:assert/strict'
import process from 'node:process'
import * as uv from 'unffi/libs/libuv'
import * as zstd from 'unffi/libs/zstd'
import * as lz4 from 'unffi/libs/lz4'
import { BrotliEncoderCompress, BrotliEncoderMaxCompressedSize } from 'unffi/libs/brotlienc'
import { BrotliDecoderDecompress } from 'unffi/libs/brotlidec'
import { openZstd } from 'unffi/libs/zstd/binding'

// Nonzero offsets and embedded NULs catch pointer and C string conversion errors.
const input = Uint8Array.of(99, 0, 255, 1, 2, 3, 0, 254, 99).subarray(1, -1)
const length = BigInt(input.byteLength)
const storage = new Uint8Array(input.byteLength + 2)
const result = storage.subarray(1, -1)
function checkOutput() {
  assert.deepEqual(result, input)
  assert.equal(storage[0], 99)
  assert.equal(storage.at(-1), 99)
}

{
  await using scoped = await openZstd()
  assert.equal(scoped.symbols.ZSTD_versionNumber(), zstd.ZSTD_versionNumber())
}

{
  storage.fill(99)
  const capacity = zstd.ZSTD_compressBound(length)
  const dest = new Uint8Array(Number(capacity))
  const size = zstd.ZSTD_compress(dest, capacity, input, length, 3)
  assert.equal(zstd.ZSTD_isError(size), 0)
  assert.equal(zstd.ZSTD_getFrameContentSize(dest, size), length)
  assert.equal(zstd.ZSTD_findFrameCompressedSize(dest, size), size)
  assert.equal(zstd.ZSTD_decompress(result, length, dest, size), length)
  checkOutput()
  const failure = zstd.ZSTD_decompress(result, length - 1n, dest, size)
  assert.equal(zstd.ZSTD_isError(failure), 1)
  assert.ok(zstd.ZSTD_getErrorName(failure).length)
}

{
  storage.fill(99)
  const dest = new Uint8Array(lz4.LZ4_compressBound(input.length))
  const size = lz4.LZ4_compress_default(input, dest, input.length, dest.length)
  assert.ok(size > 0)
  assert.equal(lz4.LZ4_decompress_safe(dest, result, size, result.length), input.length)
  checkOutput()
  assert.ok(lz4.LZ4_decompress_safe(dest, result, size, result.length - 1) < 0)
}

{
  storage.fill(99)
  const size = new BigUint64Array([BrotliEncoderMaxCompressedSize(length)])
  const dest = new Uint8Array(Number(size[0]))
  assert.equal(BrotliEncoderCompress(4, 22, 0, length, input, size, dest), 1)
  const decoded = new BigUint64Array([length])
  assert.equal(BrotliDecoderDecompress(size[0], dest, decoded, result), 1)
  assert.equal(decoded[0], length)
  checkOutput()
  decoded[0] = length - 1n
  assert.equal(BrotliDecoderDecompress(size[0], dest, decoded, result), 0)
}

{
  assert.ok(uv.uv_version() >= 0x012c00)
  assert.match(uv.uv_version_string(), /^1\./)
  assert.equal(uv.uv_os_getpid(), process.pid)
  assert.ok(uv.uv_available_parallelism() > 0)
  const start = uv.uv_hrtime()
  assert.equal(typeof start, 'bigint')
  const seconds = new Float64Array(1)
  assert.equal(uv.uv_uptime(seconds), 0)
  assert.ok(seconds[0] > 0)
  const rss = new BigUint64Array(1)
  assert.equal(uv.uv_resident_set_memory(rss), 0)
  assert.ok(rss[0] > 0n)
  const buffer = new Uint8Array(4096)
  const size = new BigUint64Array([BigInt(buffer.length)])
  assert.equal(uv.uv_cwd(buffer, size), 0)
  assert.equal(new TextDecoder().decode(buffer.subarray(0, Number(size[0]))), process.cwd())
  assert.ok(uv.uv_hrtime() >= start)
}
