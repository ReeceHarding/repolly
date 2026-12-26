// Stands in for node:path in the code we ask questions. The real one behaves differently on Windows, so half of the
// second round is asked with its Windows rules. That way the results are also the same on every computer.
import posix from 'node:path/posix'
import win32 from 'node:path/win32'

const S = globalThis.__repolly
const here = () => (S?.windows ? win32 : posix)
const pass =
  (name) =>
  (...args) =>
    here()[name](...args)

export const basename = pass('basename')
export const dirname = pass('dirname')
export const extname = pass('extname')
export const format = pass('format')
export const isAbsolute = pass('isAbsolute')
export const join = pass('join')
export const matchesGlob = pass('matchesGlob')
export const normalize = pass('normalize')
export const parse = pass('parse')
export const relative = pass('relative')
export const resolve = pass('resolve')
export const toNamespacedPath = pass('toNamespacedPath')
export let sep = here().sep
export let delimiter = here().delimiter
S?.moved?.push(() => {
  sep = here().sep
  delimiter = here().delimiter
})
export { posix, win32 }
export default {
  basename,
  dirname,
  extname,
  format,
  isAbsolute,
  join,
  matchesGlob,
  normalize,
  parse,
  relative,
  resolve,
  toNamespacedPath,
  get sep() {
    return here().sep
  },
  get delimiter() {
    return here().delimiter
  },
  posix,
  win32,
}
