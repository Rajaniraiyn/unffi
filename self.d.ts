// The public package exports point at dist, which is absent during a clean build.
declare module 'unffi' {
  export const dlopen: typeof import('./src/index.js').dlopen
}
