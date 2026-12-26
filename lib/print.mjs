// Writes questions and answers the way a person would type them.
const key = (k) => (/^[A-Za-z_$][\w$]*$/.test(k) ? k : JSON.stringify(k))
const day = (ms) => {
  if (Number.isNaN(+new Date(ms))) return 'invalid'
  const iso = new Date(ms).toISOString()
  return iso.endsWith('T00:00:00.000Z') ? iso.slice(0, 10) : iso.replace(/(:00)?\.000Z$/, 'Z')
}
const shorten = (s, max) =>
  s.length > max ? s.slice(0, Math.ceil(max * 0.6)) + '…' + s.slice(-Math.floor(max * 0.25)) : s
// Spaces and marks that cannot be seen, or not be told from an ordinary space, are written as numbers.
const INVISIBLE =
  /[\u007f-\u00a0\u00ad\u0300-\u036f\u1680\u2000-\u200f\u2028-\u202f\u205f-\u206f\u3000\ufeff]/g
const quote = (s) =>
  JSON.stringify(s).replace(INVISIBLE, (c, at, all) =>
    /[\u0300-\u036f]/.test(c) && at > 1 ? c : '\\u' + c.charCodeAt(0).toString(16).padStart(4, '0'),
  )
const ODD = {
  $u: () => 'undefined',
  $omit: () => 'undefined',
  $nan: () => 'NaN',
  $inf: (v) => (v < 0 ? '-Infinity' : 'Infinity'),
  $n: (v) => (v === '-0' ? '-0' : v),
  $big: () => '10n',
  $rep: ([s, n]) => `${quote(s)}.repeat(${Math.ceil(n / s.length)})${n % s.length ? `.slice(0, ${n})` : ''}`,
  $box: (v, go) => `new ${{ string: 'String', number: 'Number' }[typeof v] ?? 'Boolean'}(${go(v)})`,
  $s: (v) => v,
  $sym: () => 'Symbol()',
  $date: (v) => (day(v ?? NaN) === 'invalid' ? 'new Date(NaN)' : `new Date("${day(v)}")`),
  $d: (v) => (v === null ? 'Invalid Date' : `Date ${day(Date.parse(v))}`),
  $url: (v) => `new URL("${v}")`,
  $re: (v) => (typeof v === 'string' ? v : '/x/'),
  $buf: (v) => `Buffer.from(${typeof v === 'string' ? quote(v) : `[${v.join(', ')}]`})`,
  $bytes: (v) => `new Uint8Array([${(Array.isArray(v) ? v : [1, 2]).join(', ')}])`,
  $b: ([name, n]) => `${name}(${n} bytes)`,
  $map: (v, go) => `new Map(${Array.isArray(v) ? go(v) : ''})`,
  $set: (v, go) => `new Set(${Array.isArray(v) ? go(v) : '[1]'})`,
  $it: ([name, ...list], go) => `${name || 'Iterator'} ${go(list)}`,
  $j: (v, go) => go(v),
  $fn: () => '() => 1',
  $cb: (v) => (v.k === 'throw' ? '() => { throw … }' : 'callback'),
  $f: (v) => (typeof v === 'string' && v ? v : 'function'),
  $o: (v) => `${v || 'object'} {…}`,
  $hole: () => '…',
  $foo: () => 'new Foo()',
  $args: () => "(function () { return arguments })('a', 1)",
  $tag: (v) => `{ [Symbol.toStringTag]: "${v}", a: 1 }`,
  $bare: (v) => (v ? 'Object.create(null, …)' : 'Object.create(null)'),
  $loop: () => '[circular]',
  $ring: (p) =>
    p === 'cause' ? 'two errors that cause each other' : `two objects, each the ${p} of the other`,
  $str: (v) => `{ toString: () => "${v}" }`,
  $long: ([n, first], go) => `[${go(first)}, … ${n} items]`,
}

const WHOLE = 5000
export function js(x, max = 70, depth = 0) {
  const go = (v) => js(v, max, depth + 1)
  if (x === null || x === undefined) return String(x)
  if (typeof x === 'string') return shorten(quote(x), max)
  if (typeof x !== 'object') return String(x)
  const deep = depth > (max < WHOLE ? 3 : 20)
  if (Array.isArray(x)) return deep ? '[…]' : fit(x.map(go), '[', ']', max)
  if (x.$err) {
    const { message = 'boom', name, ...rest } = x.$err
    const more = Object.keys(rest).length ? `, ${go(rest)}` : ''
    return `new ${/^\w+Error$/.test(name ?? '') ? name : 'Error'}(${quote(typeof message === 'string' ? shorten(message, 40) : 'boom')}${more})`
  }
  if (x.$e) return `${x.$e[0]}(${JSON.stringify(shorten(x.$e[1], 60))})`
  const first = Object.keys(x)[0]
  if (first?.startsWith('$') && ODD[first]) return ODD[first](x[first], go)
  if (deep) return '{…}'
  return (
    fit(
      Object.entries(x).map(([k, v]) => (k === '$more' ? '…' : `${key(k)}: ${go(v)}`)),
      '{ ',
      ' }',
      max,
    ) || '{}'
  )
}
// As many items as fit.
function fit(items, open, close, max) {
  if (!items.length) return open.trim() + close.trim()
  const out = []
  let n = 0
  for (const s of items) {
    if (out.length && n + s.length > max) {
      out.push('…')
      break
    }
    out.push(s)
    n += s.length + 2
  }
  return open + out.join(', ') + close
}
const parsed = (text, max) => {
  try {
    return js(JSON.parse(text), max)
  } catch {
    // It was cut, so it can only be shown as it is.
    const plain = text
      .replace(/\{"\$[of]":(?:"(\w*)"|1)\}/g, (_, name) => name || 'function')
      .replaceAll('{"$u":1}', 'undefined')
      .replace(/"([A-Za-z_$][\w$]*)":/g, '$1: ')
    return shorten(plain, max)
  }
}
export const call = (name, args) => `${name}(${args.map((a) => js(a, 50)).join(', ')})`
// { v } or { e }, with { now } if the input was changed and { calls } if it called or logged something.
export function answer(a, max = 70) {
  if (!a) return 'no answer'
  const [name, ...message] = (a.e ?? '').split(':')
  const main =
    a.e === undefined
      ? `${a.later ? 'resolves to ' : ''}${parsed(a.v, max)}`
      : `${a.later ? 'rejects with' : 'throws'} ${name}${message.length && message.join(':') ? `: ${shorten(message.join(':'), max - 10)}` : ''}`
  const after = a.now ? `, input becomes ${parsed(a.now, max)}` : ''
  let said = ''
  if (a.calls) {
    try {
      const [first] = JSON.parse(a.calls)
      said =
        typeof first[0] === 'string' && first[0].startsWith('console.')
          ? `, logs ${first
              .slice(1)
              .map((x) => js(x, Math.max(40, max - 30)))
              .join(' ')}`
          : `, calls back with ${js(first, Math.max(40, max - 30))}`
    } catch {
      said = ', calls back'
    }
  }
  // The answers only differ on another computer than the usual one.
  return main + after + said + (a.tr ? ' in Turkish' : '') + (a.win ? ' on Windows' : '')
}
// The same answer, but not the same kind of thing: see nature() in engine/child.mjs.
export function sorts(list) {
  if (!list.every(Boolean)) return null
  const words = list.map(({ sort: _, ...a }) => JSON.stringify(a))
  const nature = list.map((a) => a.sort ?? '')
  if (new Set(words).size > 1 || new Set(nature).size === 1) return null
  const frozen = nature.map((s) => s.includes('!'))
  if (new Set(frozen).size > 1) return frozen.map((yes) => (yes ? ', frozen' : ', which can be changed'))
  if (new Set(nature.map((s) => s.startsWith('0='))).size > 1)
    return nature.map((s) => (s.startsWith('0=') ? ', the very one it was given' : ', a new one'))
  return nature.map((s) => (s ? ', with parts of the input in it' : ', with nothing of the input in it'))
}
// Do two answers part ways just where one of them was cut short?
function alikeSoFar(a, b) {
  let at = 0
  while (at < a.length && a[at] === b[at]) at++
  return a === b || [a, b].some((s) => s.slice(at, at + 3).includes('…'))
}
// What several functions said to one question. If different answers look alike because they had to be cut short,
// then this shows the part in which they differ.
export function told(list) {
  const kinds = sorts(list)
  if (kinds) return list.map((a, i) => answer(a) + kinds[i])
  const short = list.map((a) => answer(a))
  const raw = list.map((a) => JSON.stringify(a))
  const alike = short.map((s, i) => short.some((t, k) => raw[k] !== raw[i] && alikeSoFar(s, t)))
  if (!alike.includes(true)) return short
  const long = list.map((a) => answer(a, WHOLE))
  const twins = long.filter((_, i) => alike[i])
  let at = 0
  while (twins.every((s) => at < s.length && s[at] === twins[0][at])) at++
  if (new Set(twins).size === 1) return short
  const from = at < 40 ? 0 : at - 24
  return long.map((s) => (from ? '…' : '') + s.slice(from, from + 64) + (s.length > from + 64 ? '…' : ''))
}
// How much a reader has to take in to see what an example shows. Everybody knows what formatTokens(1000) should say.
// It takes a moment for formatTokens(NaN), and longer for "\u001b[31m".
function reading([ask, answers]) {
  const text = JSON.stringify(ask)
  const count = (re) => text.match(re)?.length ?? 0
  let n = text.length
  n += 40 * count(/""|"\s+"|"(?:\\n|\\t|\\r)+"/g) + 25 * count(/null/g)
  n += 15 * count(/"\$\w+"/g) + 15 * count(/"\$(?!nan|inf|date|u)\w+"/g)
  n += 30 * count(/\\u|\\[tr\\]|[^\x20-\x7e\u00c0-\u01b0\u1ea0-\u1ef9]/g)
  n += 20 * count(/[\u0130\u0131]/g) + 4 * count(/[^\w\s"[\]{}:,.$\u00c0-\u01b0\u1ea0-\u1ef9]/g)
  n += 20 * count(/\d{16}|e\+/g) + 8 * count(/(?<![\w."])(?:-\d|0(?![.\d]))/g)
  for (const a of told([answers].flat()))
    n += Math.max(0, a.length - 40) / 2 + (/^throws|^null$|^undefined$|^no answer$/.test(a) ? 20 : 0)
  return n
}
// An example is better when it tells all the versions apart.
const kinds = (answers) => new Set(told([answers].flat())).size
export const weight = ([ask, answers]) =>
  reading([ask, answers]) + (kinds(answers) < [answers].flat().length ? 200 : 0)
export const plainest = (show) => show.reduce((a, b) => (weight(b) < weight(a) ? b : a))
// 9999.00005 and 9999.00005001 may well be the same number. A computer has to round, and two ways to get there can end up
// on two sides of an edge. Whole numbers are not rounded, so a thousandth of a second more is never meant by this.
const near = (a, b) => {
  if (typeof a === 'number' && typeof b === 'number')
    return (
      a === b ||
      (!(Number.isSafeInteger(a) && Number.isSafeInteger(b)) &&
        Math.abs(a - b) <= 1e-9 * Math.max(Math.abs(a), Math.abs(b)))
    )
  if (!a || !b || typeof a !== 'object' || typeof b !== 'object') return a === b
  const keys = Object.keys(a)
  return keys.length === Object.keys(b).length && keys.every((k) => Object.hasOwn(b, k) && near(a[k], b[k]))
}
const opened = (answer) =>
  Object.fromEntries(
    Object.entries(answer ?? {}).map(([k, v]) => {
      try {
        return [k, typeof v === 'string' ? JSON.parse(v) : v]
      } catch {
        return [k, v]
      }
    }),
  )
export function onlyRounding([, answers]) {
  const [first, ...rest] = [answers].flat().map(opened)
  const text = JSON.stringify(first)
  return rest.every((x) => near(first, x)) && rest.some((x) => JSON.stringify(x) !== text)
}
// The versions that really part ways, and the ones to read first at the top.
export const drifted = (apart) =>
  worstFirst(
    apart.flatMap((q) => {
      const show = q.show.filter((x) => !onlyRounding(x))
      return show.length ? [{ ...q, show }] : []
    }),
  )
// Which ones to read first: those about something ordinary, and of those the ones with the most functions that do
// not go along with the majority. A second meeting of the same two big versions comes last.
function worstFirst(apart) {
  const rank = new Map()
  for (const q of apart) {
    const sizes = q.versions.map((v) => v.length)
    const all = sizes.reduce((a, b) => a + b)
    const others = all - Math.max(...sizes)
    rank.set(q, (reading(plainest(q.show)) < 40 ? 1e9 : 0) + others * 1e4 + all)
  }
  const met = new Set()
  const again = new Set()
  const sorted = apart.toSorted((a, b) => rank.get(b) - rank.get(a))
  for (const { versions } of sorted) {
    const pair = `${versions[0][0]} ${versions[1][0]}`
    if (met.has(pair)) again.add(versions)
    met.add(pair)
  }
  return [...sorted.filter((q) => !again.has(q.versions)), ...sorted.filter((q) => again.has(q.versions))]
}
// Versions that say the same to this one question, together: [[answer, functions]].
export function byWord(versions, answers) {
  const says = told(answers)
  return [...Map.groupBy(versions.keys(), (k) => says[k])].map(([said, ks]) => [
    said,
    ks.flatMap((k) => versions[k]),
  ])
}
