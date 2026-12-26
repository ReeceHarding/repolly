// Turns a question written as JSON into real values: dates, errors, maps, callbacks and so on.
class Foo {
  constructor() {
    this.a = 1
  }
}
// Things we handed in ourselves. Seeing one come back in an answer is not a mystery.
export const given = new WeakSet()
const give = (x) => {
  given.add(x)
  return x
}
// Every call a function makes to a callback we gave it, in order.
export const calls = []

export function makeLive(FakeDate, hole, reply) {
  const live = (x) => {
    if (!x || typeof x !== 'object') return x
    if (Array.isArray(x)) return x.map(live)
    if (x.$u || x.$omit) return undefined
    if (x.$nan) return NaN
    if (x.$rep) return x.$rep[0].repeat(Math.ceil(x.$rep[1] / x.$rep[0].length)).slice(0, x.$rep[1])
    if (x.$inf) return x.$inf * Infinity
    if (x.$date !== undefined) return new FakeDate(x.$date ?? NaN)
    if (x.$err) {
      const { message = 'boom', name, cause, ...rest } = x.$err
      const text = typeof message === 'string' ? message : 'boom'
      const Kind = name === 'TypeError' ? TypeError : Error
      const e = cause ? new Kind(text, { cause: live(cause) }) : new Kind(text)
      e.stack = 'Error: ' + e.message
      if (name && name !== 'TypeError') e.name = String(name)
      try {
        Object.assign(e, live(rest))
      } catch {}
      return e
    }
    if (x.$map !== undefined)
      return Array.isArray(x.$map) ? new Map(live(x.$map)) : new Map(x.$map ? [['a', 1]] : [])
    if (x.$set) return new Set(Array.isArray(x.$set) ? live(x.$set) : [1])
    if (x.$re) return /x/
    if (x.$url) return new URL(x.$url, 'https://example.com/')
    if (x.$fn) return give(() => 1)
    if (x.$cb)
      return give((...args) => {
        if (calls.length < 200) calls.push(args)
        if (x.$cb.k === 'throw') throw new Error('callback failed')
        return live(reply(x.$cb, args))
      })
    if (x.$hole) return give(hole())
    if (x.$sym) return Symbol.for('s')
    if (x.$big) return 10n
    if (x.$box !== undefined) return Object(x.$box)
    if (x.$foo) return new Foo()
    // Plain objects by their parent, but not by what they call themselves.
    if (x.$args)
      return (function () {
        return arguments
      })('a', 1)
    if (x.$tag) return { [Symbol.toStringTag]: x.$tag, a: 1 }
    if (x.$bare !== undefined) return Object.assign(Object.create(null), x.$bare ? { a: 1 } : {})
    if (x.$bytes) return new Uint8Array(Array.isArray(x.$bytes) ? x.$bytes : [1, 2])
    if (x.$buf !== undefined) return Buffer.from(x.$buf)
    if (x.$loop) {
      const o = { a: 1 }
      o.self = o
      return o
    }
    // Two errors that are the cause of each other, or two objects that are each other's parent.
    if (x.$ring) {
      const [a, b] = ['a', 'b'].map((s) => (x.$ring === 'cause' ? new Error(s) : { name: s }))
      a[x.$ring] = b
      b[x.$ring] = a
      return a
    }
    if (x.$str) return { toString: give(() => x.$str) }
    return Object.fromEntries(Object.entries(x).map(([k, v]) => [k, live(v)]))
  }
  return live
}
