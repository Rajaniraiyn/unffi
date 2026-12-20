import { expect, test } from 'bun:test'
import { openLibdl } from '../src/linux/libdl.js'
import { pthreadSchema } from '../src/linux/pthread.js'
import { coreFoundationSchema } from '../src/macos/CoreFoundation.js'
import { securitySchema } from '../src/macos/Security.js'
import { t } from '../src/types.js'

test('native-width signatures use the guarded unsigned word token', () => {
  expect(pthreadSchema.pthread_self.returns).toBe(t.usize)
  for (const arg of pthreadSchema.pthread_equal.args) expect(arg).toBe(t.usize)
  expect(securitySchema.SecRandomCopyBytes.args[1]).toBe(t.usize)
  for (const [name, symbol] of Object.entries(coreFoundationSchema)) {
    if (name.endsWith('GetTypeID')) expect(symbol.returns).toBe(t.usize)
  }
})

test.skipIf(process.platform !== 'linux')('dlerror clears the current thread’s pending message', async () => {
  await using libdl = await openLibdl()
  libdl.symbols.dlerror()
  expect(libdl.symbols.dlerror()).toBeNull()
})
