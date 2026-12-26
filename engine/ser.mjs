// Turns an answer into something that can be compared. Anything we cannot look inside (a function, an object
// with private fields) counts as a blind spot, and a flock with a blind spot is never called certain.
import { createHash } from 'node:crypto'
import { given } from './live.mjs'

const MAX = 200
// In a graph every node leads to every other one, and written out as a tree that never ends.
const PARTS = 30_000
let parts = 0
let total = 0
export const written = () => total
const md5 = (b) => createHash('md5').update(b).digest('base64').slice(0, 10)
let blind = 0
export const blindSpots = () => {
  const n = blind
  blind = 0
  return n
}
// Something from a package that is not installed has got into the answer. Then it is no answer. See stub.cjs.
export const STAND_IN = Symbol('stand-in')
let foreign = false
export const sawStandIn = () => {
  const saw = foreign
  foreign = false
  return saw
}
export const cannotSee = (name) => {
  blind++
  return { $o: String(name ?? '') }
}

// Looking up "constructor" in a table returns JavaScript's own Object function. That one can be told by name.
const builtin = (f) =>
  typeof f.name === 'string' &&
  !f.name.startsWith('bound ') &&
  /\{\s*\[native code\]\s*\}$/.test(Function.prototype.toString.call(f))

export function ser(x, above = []) {
  if (!above.length) parts = 0
  total++
  if (++parts > PARTS) return cannotSee('too much')
  if (x === undefined) return { $u: 1 }
  if (x === null || typeof x === 'boolean') return x
  if (typeof x === 'string') return x.length > 700 ? `${x.slice(0, 120)}…${x.length}#${md5(x)}` : x
  // 0 and -0 are the same to ===. And (a + b) / 3 is a / 3 + b / 3, but for the last digit.
  if (typeof x === 'number')
    return Number.isInteger(x) ? x + 0 : Number.isFinite(x) ? Number(x.toPrecision(12)) : { $n: String(x) }
  if (typeof x === 'bigint') return { $n: x + 'n' }
  if (typeof x === 'symbol') return { $s: String(x) }
  if (given.has(x)) return { $f: 1 }
  if (typeof x === 'function' && x[STAND_IN] === true) foreign = true
  if (typeof x === 'function') return builtin(x) ? { $f: x.name } : cannotSee('function')
  if (above.includes(x)) return { $loop: above.length - above.indexOf(x) }
  if (above.length > 12) return cannotSee('too deep')

  const path = [...above, x]
  const go = (v) => ser(v, path)
  if (x instanceof Date) return { $d: Number.isNaN(+x) ? null : x.toISOString() }
  if (x instanceof RegExp) return { $re: String(x) }
  if (x instanceof String || x instanceof Number || x instanceof Boolean) return { $box: go(x.valueOf()) }
  if (Array.isArray(x))
    return x.length > MAX * 2 ? { $long: [x.length, ...x.slice(0, MAX * 2).map(go)] } : x.map(go)
  if (ArrayBuffer.isView(x) || x instanceof ArrayBuffer) {
    const b = x instanceof ArrayBuffer ? Buffer.from(x) : Buffer.from(x.buffer, x.byteOffset, x.byteLength)
    return { $b: [x.constructor?.name ?? '', b.length, md5(b)] }
  }
  if (typeof x.toJSON === 'function') return { $j: go(x.toJSON()) }
  if (typeof x[Symbol.iterator] === 'function') {
    const a = []
    for (const v of x) if (a.push(go(v)) > MAX) break
    return { $it: [x.constructor?.name ?? '', ...a] }
  }

  const o = Object.create(null)
  if (x instanceof Error) o.$e = [String(x.name), String(x.message)]
  const keys = Object.keys(x)
  for (const k of keys.slice(0, MAX))
    try {
      o[k] = go(x[k])
    } catch {
      o[k] = cannotSee('getter')
    }
  if (keys.length > MAX) o.$more = keys.length
  const proto = Object.getPrototypeOf(x)
  if (!keys.length && !o.$e && proto !== null && proto !== Object.prototype)
    return cannotSee(x.constructor?.name)
  return o
}
