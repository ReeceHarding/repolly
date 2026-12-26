// Turns a regular expression into texts that walk through all its corners: every alternative, every character it
// lists, the fewest and the most repeats, and also the near misses: one repeat too few, one character next door.
// Two patterns that differ in one place then get at least one text that tells them apart.

const thin = (list, n) =>
  list.length <= n ? list : Array.from({ length: n }, (_, i) => list[Math.floor((i * list.length) / n)])
const unique = (list) => [...new Set(list)]

const CLASS = {
  d: { good: ['0', '7'], near: ['x', '-'], has: (c) => /^\d$/.test(c) },
  w: { good: ['a', 'Z', '5', '_'], near: ['-', '.', 'é'], has: (c) => /^\w$/.test(c) },
  s: {
    good: [' ', '\t', '\n', '\r', '\u00a0', '\f', '\v', '\u3000', '\ufeff'],
    near: ['x', ''],
    has: (c) => /^\s$/.test(c),
  },
  '.': { good: ['x', ' ', 'é'], near: ['\n'], has: (c) => c !== '\n' },
}
const other = ({ good, near, has }) => ({ good: near, near: good, has: (c) => !has(c) })
const letter = (c) => /^\p{L}$/u.test(c)
const LETTERS = { good: ['a', 'é', 'Đ', '李'], near: ['1', '-', ' '], has: letter }
const EMOJI = { good: ['🎉', '❤️'], near: ['a', '©'], has: (c) => /^\p{Extended_Pictographic}$/u.test(c) }
const MARKS = {
  good: ['\u0301', '。', '$', '-', '!'],
  near: ['a', '1'],
  has: (c) => !/^[\p{L}\p{N}\s]$/u.test(c),
}
const PLAIN = ['x', 'A', '1', ' ', '-', '.', '/', '_', 'é', '\n', '李', '🎉']
const ESCAPES = { n: '\n', r: '\r', t: '\t', f: '\f', v: '\v', 0: '\0' }

// Reads the pattern into: seq (one after another), alt (one of), set (one character), rep (repeats).
function parse(src) {
  let at = 0
  let caught = 0
  const byName = new Map()
  const eat = (s) => src.startsWith(s, at) && ((at += s.length), true)
  const hex = (n) => {
    const code = parseInt(src.slice(at, at + n), 16)
    at += n
    return Number.isNaN(code) ? '' : String.fromCharCode(code)
  }
  // Just after a backslash. Gives a character or a class.
  const escape = (inSet) => {
    const c = src[at++] ?? ''
    if ('dws'.includes(c.toLowerCase()) && c) {
      const known = CLASS[c.toLowerCase()]
      return c === c.toLowerCase() ? known : other(known)
    }
    if (c === 'p' || c === 'P') {
      const name = /^\{([^}]*)\}/.exec(src.slice(at))
      if (!name) return { good: [c], near: [] }
      at += name[0].length
      const known = /Emoji|Pictographic/.test(name[1])
        ? EMOJI
        : /^(L|Letter|Alphabetic|Script|ID)/.test(name[1])
          ? LETTERS
          : /^N/.test(name[1])
            ? CLASS.d
            : MARKS
      return c === 'p' ? known : other(known)
    }
    if (c === 'x') return hex(2)
    if (c === 'u') {
      const long = /^\{([0-9a-f]+)\}/i.exec(src.slice(at))
      if (!long) return hex(4)
      at += long[0].length
      const code = parseInt(long[1], 16)
      return code <= 0x10ffff ? String.fromCodePoint(code) : ''
    }
    if (c === 'c') return String.fromCharCode((src.charCodeAt(at++) || 0) % 32)
    if (c === 'b' && inSet) return '\b'
    if (!inSet) {
      if (c === 'b' || c === 'B') return null
      if (c === 'k') {
        const name = /^<([^>]*)>/.exec(src.slice(at))
        at += name?.[0].length ?? 0
        return { same: byName.get(name?.[1]) ?? 0 }
      }
      if (/[1-9]/.test(c)) return { same: Number(c) - 1 }
    }
    return ESCAPES[c] ?? c
  }
  const one = () => {
    if (eat('\\')) return escape(true)
    const c = String.fromCodePoint(src.codePointAt(at))
    at += c.length
    return c
  }
  const set = () => {
    const no = eat('^')
    const listed = [] // characters and the ends of ranges
    const beside = [] // the characters next door
    const tests = []
    while (at < src.length && !eat(']')) {
      const from = one()
      if (typeof from !== 'string') {
        listed.push(...from.good)
        tests.push(from.has)
        continue
      }
      const range = src[at] === '-' && at + 1 < src.length && src[at + 1] !== ']'
      const back = at
      if (range) at++
      const to = range ? one() : from
      if (typeof to !== 'string') {
        at = back
        listed.push(from)
        tests.push((c) => c === from)
        continue
      }
      const [a, b] = [from.codePointAt(0) ?? 0, to.codePointAt(0) ?? 0]
      tests.push((c) => c.codePointAt(0) >= a && c.codePointAt(0) <= b)
      listed.push(from, to)
      if (b - a > 3) listed.push(String.fromCodePoint((a + b) >> 1))
      if (range)
        for (const n of [a - 1, b + 1]) if (n >= 32 && n < 0xd800) beside.push(String.fromCodePoint(n))
    }
    const has = (c) => tests.some((t) => t(c))
    const out = unique([...beside, ...PLAIN]).filter((c) => !has(c))
    const good = unique(listed)
    return no ? { t: 'set', good: out.slice(0, 8), near: good } : { t: 'set', good, near: out.slice(0, 6) }
  }
  const atom = () => {
    if (eat('(')) {
      // Looking ahead or behind takes no room, but what it looks for belongs in the questions.
      const look = eat('?=') || eat('?!') || eat('?<=') || eat('?<!')
      let n = !look && src[at] !== '?' ? caught++ : -1
      if (!look && eat('?') && !eat(':')) {
        const name = /^(<([^>]*)>|[a-z-]*:)/.exec(src.slice(at))
        at += name?.[0].length ?? 0
        if (name?.[2] !== undefined) byName.set(name[2], (n = caught++))
      }
      const inside = alt()
      eat(')')
      if (look) return { t: 'alt', of: [{ t: 'seq', of: [] }, inside] }
      return n < 0 ? inside : { t: 'catch', of: inside, n }
    }
    if (eat('[')) return set()
    if (eat('^') || eat('$')) return null
    if (eat('.')) return { t: 'set', ...CLASS['.'] }
    if (eat('\\')) {
      const c = escape(false)
      if (c === null) return null
      if (c.same !== undefined) return { t: 'same', n: c.same }
      return typeof c === 'string' ? { t: 'char', c } : { t: 'set', ...c }
    }
    const c = String.fromCodePoint(src.codePointAt(at))
    at += c.length
    return { t: 'char', c }
  }
  const seq = () => {
    const of = []
    while (at < src.length && src[at] !== '|' && src[at] !== ')') {
      const x = atom()
      const many = /^(?:([*+?])|\{(\d+)(,?)(\d*)\})\??/.exec(src.slice(at))
      if (many) {
        at += many[0].length
        const [, sign, low, comma, high] = many
        const min = sign ? (sign === '+' ? 1 : 0) : Number(low)
        const max = sign ? (sign === '?' ? 1 : Infinity) : high ? Number(high) : comma ? Infinity : min
        if (x) of.push({ t: 'rep', of: x, min, max })
      } else if (x) of.push(x)
    }
    return { t: 'seq', of }
  }
  const alt = () => {
    const of = [seq()]
    while (eat('|')) of.push(seq())
    return of.length > 1 ? { t: 'alt', of } : of[0]
  }
  const all = alt()
  // A stray bracket: the text is not a pattern after all.
  return at < src.length ? null : all
}

const MANY = 48
export const CATCH = '\ue001' // stands where a group catches something
let hollow = -1 // the group that is left open

// (['"]).*\1 wants the same quote again at the end. Which one it was is only known once the whole text is there. Until
// then there are notes in it: here a group begins, here it ends, here it comes again.
const [BEGIN, END, AGAIN] = ['\ue002', '\ue003', '\ue004']
const note = (kind, n) => kind + String.fromCharCode(0xe100 + n)
function settle(s) {
  if (!s.includes(BEGIN) && !s.includes(AGAIN)) return s
  const caught = new Map()
  const open = []
  let out = ''
  for (let i = 0; i < s.length; i++) {
    if (s[i] === BEGIN) open.push(out.length, i++)
    else if (s[i] === END) {
      open.pop()
      caught.set(s[++i], out.slice(open.pop()))
    } else if (s[i] === AGAIN) out += caught.get(s[++i]) ?? ''
    else out += s[i]
  }
  return out
}

function walk(x) {
  switch (x.t) {
    case 'catch': {
      const noted = (list) => list.map((s) => note(BEGIN, x.n) + s + note(END, x.n))
      if (x.n === hollow) return { good: noted([CATCH]), near: [] }
      const { good, near } = walk(x.of)
      return { good: noted(good), near: noted(near) }
    }
    case 'same':
      return { good: [note(AGAIN, x.n)], near: ['', 'x'] }
    case 'char':
      return { good: [x.c], near: [] }
    case 'set':
      return x
    case 'alt': {
      const parts = x.of.map(walk)
      return {
        good: unique(parts.flatMap((p) => p.good)).slice(0, MANY * 2),
        near: unique(parts.flatMap((p) => p.near)).slice(0, MANY),
      }
    }
    case 'rep': {
      const { good, near } = walk(x.of)
      if (!good.length) return { good: [''], near }
      const times = (n, from = 0) =>
        Array.from({ length: Math.min(n, 60) }, (_, i) => good[(from + i) % good.length]).join('')
      const most = x.max === Infinity ? x.min + 3 : x.max
      const one = Math.max(x.min, 1)
      return {
        good: unique([
          ...good.map((c) => (one === 1 ? c : c.repeat(Math.min(one, 60)))),
          times(x.min),
          times(x.min + (x.max > x.min ? 1 : 0), 1),
          times(most),
        ]),
        near: unique([
          ...(x.min ? [times(x.min - 1)] : []),
          ...(x.max < 60 ? [times(x.max + 1)] : []),
          ...near.map((c) => (one > 1 && one < 60 ? times(one - 1) + c : c)),
        ]),
      }
    }
    default: {
      // One after another. Text number i takes corner i of every part, so all corners get their turn.
      const parts = x.of.map(walk).filter((p) => p.good.length)
      const most = Math.min(MANY * 2, Math.max(1, ...parts.map((p) => p.good.length)))
      const round = (shift) =>
        Array.from({ length: most }, (_, i) =>
          parts.map((p, j) => p.good[(i + j * shift) % p.good.length]).join(''),
        )
      // The second round pairs the corners up differently.
      const good = parts.filter((p) => p.good.length > 1).length > 1 ? [...round(0), ...round(1)] : round(0)
      const near = []
      for (const [j, p] of parts.entries())
        for (const c of p.near.slice(0, 8)) near.push(parts.map((q, k) => (k === j ? c : q.good[0])).join(''))
      return { good: unique(good), near: unique(near) }
    }
  }
}

// pattern: "/…/flags". Gives texts that fit it, texts that only just do not, and for every group that catches
// something a text with CATCH in its place.
export function corners(pattern) {
  const m = /^\/(.*)\/([a-z]*)$/s.exec(pattern)
  if (!m || m[1].length > 4000) return { good: [], near: [], groups: [] }
  let tree
  try {
    tree = parse(m[1])
  } catch {}
  if (!tree) return { good: [], near: [], groups: [] }
  const { good, near } = walk(tree)
  const fits = (list) => unique(list.map(settle)).filter((s) => s.length && s.length <= 120)
  const found = thin(fits(good), 40)
  if (m[2].includes('i')) found.push(...found.slice(0, 4).map((s) => s.toUpperCase()))
  const groups = []
  for (hollow = 0; hollow < 6; hollow++) {
    const s = walk(tree).good.find((s) => s.includes(CATCH))
    if (s === undefined) break
    groups.push(settle(s))
  }
  hollow = -1
  return { good: unique(found), near: thin(fits(near), 24), groups }
}
