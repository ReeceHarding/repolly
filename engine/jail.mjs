// The interview room. Everything a function could reach outside itself (network, clock, browser, processes)
// is replaced. A function that touches any of it has that question thrown out. Nothing is guessed.
import { createHash } from 'node:crypto'
import { readFileSync, writeSync } from 'node:fs'
import { pathToFileURL } from 'node:url'
import { calls, makeLive } from './live.mjs'
import { STAND_IN } from './ser.mjs'
import { fits, values } from './shapes.mjs'
import { NOW } from './values.mjs'

export const job = JSON.parse(readFileSync(process.env.REPOLLY_JOB, 'utf8'))
// Code from the repo may print things too, so our own lines carry a mark.
export const say = (o) => writeSync(1, '\n' + job.mark + JSON.stringify(o) + '\n')
process.argv = ['node', 'x.js']

const S = (globalThis.__repolly = {
  armed: false,
  touched: false,
  windows: false,
  moved: [],
  steps: 0,
  mark: STAND_IN,
})
class Trip extends Error {}
const trip = () => {
  if (!S.armed) return
  S.touched = true
  throw new Trip('outside')
}

// Time stands still and random numbers repeat, so that two functions are asked under the same conditions.
const now = job.now ?? NOW
class FakeDate extends Date {
  constructor(...a) {
    if (a.length) super(...a)
    else super(now)
  }
  static now() {
    return now
  }
}
globalThis.Date = FakeDate
let seed = 1
export const sameDice = () => (seed = 1)
Math.random = () => {
  seed = (seed * 48271) % 2147483647
  return seed / 2147483647
}

// Whatever a function takes from the computer it runs on is fixed here: Linux, American English. Every other
// question of the second round is asked on a Windows computer in Turkey, where 1,234.5 is written 1.234,5, a small I
// has no dot and paths have backslashes. Two functions are only the same if they are the same there too.
export const HOME = { language: 'en-US', windows: false }
export const AWAY = { language: 'tr-TR', windows: true }
let place = HOME
export function travel(to) {
  if (to === place) return
  place = to
  S.windows = to.windows
  S.moved.forEach((f) => f())
}
Object.defineProperty(process, 'platform', { get: () => (place.windows ? 'win32' : 'linux') })
process.cwd = () => (place.windows ? 'C:\\work\\app' : '/work/app')
const orHere = ([l, ...rest]) => [l === undefined || l?.length === 0 ? place.language : l, ...rest]
for (const [kind, names] of [
  [Number, ['toLocaleString']],
  [BigInt, ['toLocaleString']],
  [Date, ['toLocaleString', 'toLocaleDateString', 'toLocaleTimeString']],
  [String, ['toLocaleLowerCase', 'toLocaleUpperCase']],
])
  for (const k of names) {
    const real = kind.prototype[k]
    kind.prototype[k] = function (...a) {
      return Reflect.apply(real, this, orHere(a))
    }
  }
const compare = String.prototype.localeCompare
String.prototype.localeCompare = function (other, ...a) {
  return Reflect.apply(compare, this, [other, ...orHere(a)])
}
for (const k of Object.getOwnPropertyNames(Intl))
  if (/^[A-Z]/.test(k) && k !== 'Locale' && typeof Intl[k] === 'function')
    Intl[k] = new Proxy(Intl[k], {
      construct: (t, a, n) => Reflect.construct(t, orHere(a), n),
      apply: (t, self, a) => Reflect.apply(t, self, orHere(a)),
    })

const hole = () =>
  new Proxy(function () {}, {
    get(t, k) {
      if (k === 'then') return undefined
      if (k === 'prototype') return t.prototype
      if (k === Symbol.toPrimitive) {
        trip()
        return () => ''
      }
      if (k === Symbol.iterator) return function* () {}
      trip()
      return hole()
    },
    apply() {
      trip()
      return hole()
    },
    construct() {
      trip()
      return hole()
    },
    set() {
      trip()
      return true
    },
    has() {
      trip()
      return false
    },
    ownKeys(t) {
      trip()
      return Reflect.ownKeys(t)
    },
  })
// Which spots of the code were reached: file number -> list of spots. See lib/prepare.mjs. What was only reached in
// questions that were thrown out, because the function touched something that is not here, has a 0.
let marks = new Map()
let file = -1
let spots = []
const news = []
globalThis.__repollyHit = (f, k) => {
  if (f !== file) {
    file = f
    spots = marks.get(f) ?? marks.set(f, []).get(f)
  }
  if (!spots[k]) {
    spots[k] = 1
    news.push(spots, k)
  }
}
export const throwOut = () => {
  for (let i = 0; i < news.length; i += 2) news[i][news[i + 1]] = 0
}
// A check in the code: did it say yes or no? When the other answer is an easy one (1: no, 2: yes, 3: either) and still
// never comes, the check has no choice.
const AGAIN = 40
globalThis.__repollySaw = (f, k, answer, easy) => {
  const [came, other] = answer ? [k, k + 1] : [k + 1, k]
  __repollyHit(f, came)
  if (easy & (answer ? 1 : 2) && ++spots[came] > AGAIN && spots[other] === undefined) __repollyHit(f, other)
  return answer
}
// TABLE[word]: was there ever something in it?
globalThis.__repollyGot = (f, k, answer) => {
  __repollyHit(f, k + 1)
  if (answer !== undefined) __repollyHit(f, k)
  return answer
}
export const takeMarks = () => {
  const all = marks
  marks = new Map()
  file = -1
  return all
}
// import(name), where the name is not written down. It could be anything.
globalThis.__repollyImport = () => {
  trip()
  return Promise.resolve(hole())
}
// Every loop in the repo's code counts its rounds here. A question that leads to an endless loop is thrown out, after
// the same number of rounds on every computer.
const ROUNDS = 200_000
globalThis.__repollyTick = () => {
  if (S.armed && ++S.steps > ROUNDS) trip()
}
globalThis.__repollyBase = (f) => {
  try {
    const base = f()
    if (typeof base === 'function' || base === null) return base
  } catch {}
  return hole()
}
globalThis.__repollyTry = (f) => {
  try {
    return f()
  } catch {
    return hole()
  }
}

globalThis.__repollySome = (f) => globalThis.__repollyTry(f) ?? hole()

// What a callback answers depends only on what it was asked.
const pick = (text, n) => {
  let h = 7
  for (let i = 0; i < text.length; i++) h = (h * 31 + text.charCodeAt(i)) % 1000003
  return h % n
}
const reply = ({ r, k }, args) => {
  // Every object has a "constructor", which matters when an answer is used as a key.
  const list = [...values(r, 8), ...(fits(r, 'constructor') ? ['constructor'] : [])]
  let text = ''
  try {
    text = JSON.stringify(args) ?? ''
  } catch {}
  return list[(pick(text, list.length) + k) % list.length]
}
export const live = makeLive(FakeDate, hole, reply)

// Errors a function makes itself come through here. Errors V8 makes do not.
const made = new WeakSet()
for (const k of [
  'Error',
  'TypeError',
  'RangeError',
  'SyntaxError',
  'ReferenceError',
  'URIError',
  'EvalError',
]) {
  const mark = (e) => {
    made.add(e)
    return e
  }
  globalThis[k] = new Proxy(globalThis[k], {
    construct: (t, a, n) => mark(Reflect.construct(t, a, n)),
    apply: (t, self, a) => mark(Reflect.apply(t, self, a)),
  })
}
export const byHand = (e) => e !== null && typeof e === 'object' && made.has(e)

const BROWSER =
  'window document localStorage sessionStorage location history fetch WebSocket EventSource BroadcastChannel XMLHttpRequest HTMLElement Element Node Image Bun Deno indexedDB requestAnimationFrame cancelAnimationFrame matchMedia getComputedStyle ResizeObserver MutationObserver IntersectionObserver customElements DOMParser CSS self React'
for (const k of BROWSER.split(' '))
  Object.defineProperty(globalThis, k, { value: hole(), writable: true, configurable: true })
for (const k of ['setTimeout', 'setInterval', 'setImmediate', 'queueMicrotask'])
  globalThis[k] = () => {
    trip()
    return { unref() {}, ref() {} }
  }
// Node 22 changes its mind: URL.canParse('http://é/') says yes, and no after a few thousand calls, when it has been
// optimized.
URL.canParse = (...a) => {
  try {
    return Boolean(new URL(...a))
  } catch {
    return false
  }
}
// What a function logs is part of its answer.
for (const k of ['log', 'warn', 'error', 'info', 'debug', 'trace', 'table'])
  console[k] = (...args) => {
    if (S.armed && calls.length < 200) calls.push(['console.' + k, ...args])
  }

const exit = process.reallyExit.bind(process)
const PROCESS =
  'kill _kill abort reallyExit chdir umask setuid setgid seteuid setegid setgroups initgroups dlopen binding _linkedBinding _debugProcess _debugEnd _startProfilerIdleNotifier send disconnect getBuiltinModule'
for (const k of PROCESS.split(' '))
  try {
    Object.defineProperty(process, k, { value: () => trip(), writable: true, configurable: true })
  } catch {}
for (const k of ['stdout', 'stderr', 'stdin'])
  Object.defineProperty(process, k, { value: hole(), configurable: true })
process.on('unhandledRejection', () => {})
process.on('uncaughtException', () => {})
process.exit = () => {
  trip()
}
export const finish = () => {
  say({ done: 1 })
  exit(0)
}

// Says it is still alive every 0.3 seconds, so that the parent only gives up when a single question hangs.
// A function that is hopelessly slow is dropped, early if possible. Stopping halfway and keeping the rest
// would make the result depend on how fast the machine is.
export function stopwatch(limit, questions = 1) {
  const start = performance.now()
  let beat = start
  let last = start
  let n = 0
  return () => {
    const now = performance.now()
    const took = now - last
    last = now
    if (now - beat > 300) {
      beat = now
      say({ alive: 1 })
    }
    const spent = now - start
    return (
      spent > limit || took > 500 || (++n > 4 && spent > 250 && (spent / (n - 1)) * questions > limit * 1.5)
    )
  }
}

const loaded = new Map()
export async function load(dir, out) {
  const url = pathToFileURL(`${dir}/${out}`).href
  if (!loaded.has(url)) loaded.set(url, await import(url))
  return loaded.get(url)
}

// Asks one question. Returns null if the function reached outside, or { o } or { e }.
export function call(fn, args) {
  S.touched = false
  S.steps = 0
  S.armed = true
  news.length = 0
  let o, e
  try {
    o = fn(...args)
  } catch (x) {
    e = x ?? new Error('null')
  }
  S.armed = false
  const outside =
    S.touched ||
    e instanceof Trip ||
    e?.message === 'stub' ||
    (e?.name === 'ReferenceError' && / is not defined$/.test(e.message)) ||
    e?.code === 'ERR_ACCESS_DENIED'
  if (!outside) return { o, e }
  throwOut()
  return null
}
export const digest = () => createHash('md5')
