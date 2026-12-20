if (process.platform !== 'darwin') {
  console.log('This example uses macOS libSystem and only runs on macOS.')
  process.exit(0)
}

const libSystem = await import('unffi/system/macos/libSystem')

const pid = libSystem.getpid()
const nativeLength = libSystem.strlen('native-unffi')
const order = libSystem.strcmp('apple', 'banana')
const answer = libSystem.atoi('42')

console.log({ pid, nativeLength, order, answer })
