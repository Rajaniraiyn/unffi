import assert from 'node:assert/strict'
import process from 'node:process'

globalThis.process ??= process

const target = process.argv[2]
if (target === 'linux') {
  assert.equal(process.platform, 'linux')
  const uuid = await import('unffi/system/linux/libuuid')
  const input = '00112233-4455-4677-8899-aabbccddeeff'
  const storage = new Uint8Array(18).fill(0x55)
  const id = storage.subarray(1, 17)
  assert.equal(uuid.uuid_parse(input, id), 0)
  assert.equal(storage[0], 0x55)
  assert.equal(storage[17], 0x55)
  assert.equal(uuid.uuid_type(id), 4)
  assert.equal(uuid.uuid_variant(id), 1)
  const copy = new Uint8Array(16)
  uuid.uuid_copy(copy, id)
  assert.equal(uuid.uuid_compare(copy, id), 0)
  uuid.uuid_clear(copy)
  assert.equal(uuid.uuid_is_null(copy), 1)
  assert.equal(uuid.uuid_is_null(id), 0)
  const text = new Uint8Array(37).fill(0xff)
  uuid.uuid_unparse_upper(id, text)
  assert.equal(new TextDecoder().decode(text), input.toUpperCase() + '\0')
  uuid.uuid_unparse_lower(id, text)
  assert.equal(new TextDecoder().decode(text), input + '\0')
  assert.equal(uuid.uuid_parse('invalid', copy), -1)
  uuid.uuid_generate_random(copy)
  assert.equal(uuid.uuid_type(copy), 4)
} else if (target === 'macos') {
  assert.equal(process.platform, 'darwin')
  const blas = await import('unffi/system/macos/Accelerate')
  const x = new Float32Array([99, -3, 88, 4]).subarray(1)
  const y = new Float64Array(x)
  assert.equal(blas.cblas_sdot(2, x, 2, x, 2), 25)
  assert.equal(blas.cblas_ddot(2, y, 2, y, 2), 25)
  assert.equal(blas.cblas_sasum(2, x, 2), 7)
  assert.equal(blas.cblas_dasum(2, y, 2), 7)
  assert.equal(blas.cblas_snrm2(2, x, 2), 5)
  assert.equal(blas.cblas_dnrm2(2, y, 2), 5)
} else if (target === 'windows') {
  assert.equal(process.platform, 'win32')
  const { htons, ntohs, htonl, ntohl } = await import('unffi/system/windows/ws2_32')
  assert.equal(htons(0x12ff), 0xff12)
  assert.equal(ntohs(0xff12), 0x12ff)
  assert.equal(htonl(0x123456ff), 0xff563412)
  assert.equal(ntohl(0xff563412), 0x123456ff)
} else {
  throw new Error('Usage: system-extra.mjs <linux|macos|windows>')
}
