// Stands in for every package that is not installed. Silent while a file loads. If a function touches it
// while being asked, that question is thrown out.
const S = (globalThis.__repolly ??= { armed: false, touched: false, mark: Symbol('stand-in') })
class StubTouched extends Error {}
const hit = () => {
  if (S.armed) {
    S.touched = true
    throw new StubTouched('stub')
  }
}
const target = function () {}
// esbuild copies a CommonJS package onto a new object with this prototype, so the prototype has to answer to every name too.
const proto = new Proxy(Object.create(null), {
  get(t, k) {
    return k === Symbol.toStringTag || k === '__esModule' ? undefined : k === 'default' ? stub : stub[k]
  },
  has() {
    return true
  },
  getPrototypeOf() {
    return null
  },
})
const stub = new Proxy(target, {
  get(t, k) {
    if (k === S.mark) return true // asked by ser.mjs, which must not take it for an answer
    if (k === '__esModule') return true
    if (k === 'then') return undefined
    if (k === Symbol.toPrimitive) {
      hit()
      return () => ''
    }
    if (k === Symbol.iterator) {
      hit()
      return function* () {}
    }
    if (k === 'prototype') return t.prototype
    if (k === Symbol.hasInstance)
      return () => {
        hit()
        return false
      }
    hit()
    return stub
  },
  apply() {
    hit()
    return stub
  },
  construct() {
    hit()
    return stub
  },
  has() {
    hit()
    return true
  },
  set() {
    return true
  },
  ownKeys(t) {
    hit()
    return Reflect.ownKeys(t)
  },
  getOwnPropertyDescriptor(t, k) {
    return Reflect.getOwnPropertyDescriptor(t, k)
  },
  getPrototypeOf() {
    return proto
  },
})
module.exports = stub
