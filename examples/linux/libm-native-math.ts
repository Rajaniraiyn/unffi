if (process.platform !== 'linux') {
  console.log('This example uses Linux libm and only runs on Linux.')
  process.exit(0)
}

const libm = await import('unffi/system/linux/libm')

const angle = Math.PI / 3
console.log({
  cos: libm.cos(angle),
  sin: libm.sin(angle),
  sqrt: libm.sqrt(81),
  fabs: libm.fabs(-123.456),
})
