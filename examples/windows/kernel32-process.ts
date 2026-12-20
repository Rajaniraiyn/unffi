if (process.platform !== 'win32') {
  console.log('This example uses kernel32.dll and only runs on Windows.')
  process.exit(0)
}

const kernel32 = await import('unffi/system/windows/kernel32')

console.log({
  processId: kernel32.GetCurrentProcessId(),
  threadId: kernel32.GetCurrentThreadId(),
  uptimeMs: kernel32.GetTickCount64(),
  nativeStringLength: kernel32.lstrlenA('native-unffi'),
})
