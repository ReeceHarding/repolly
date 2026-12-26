// The only file that ever runs code from the repo, always inside a locked process.
import {
  AWAY,
  breath,
  budget,
  byHand,
  call,
  digest,
  finish,
  HOME,
  hurry,
  job,
  live,
  load,
  sameDice,
  say,
  takeMarks,
  takePatterns,
  throwOut,
  travel,
  wasTired,
  workedHard,
} from './jail.mjs'
import { calls } from './live.mjs'
import { blindSpots, cannotSee, sawStandIn, ser } from './ser.mjs'
import { dreamer, nudger } from './random.mjs'
import { fits, meet, numbersIn, questions, take } from './shapes.mjs'

const write = (x) => {
  try {
    return JSON.stringify(ser(x))
  } catch {
    cannotSee()
    return '?'
  }
}
const isThing = (v) => v !== null && typeof v === 'object'

// What a function handed back at once is dealt with at once, and only a promise is waited for. An await for nothing
// would let whatever an earlier call left behind run in between, and that changes what some functions say.
const once = (x, then) => (x instanceof Promise ? x.then(then) : then(x))

// Questions for one signature, with what the input looks like before anybody touches it.
const asked = new Map()
function askList(sig, max, more) {
  const id = sig + '|' + max
  if (!more && asked.has(id)) return asked.get(id)
  const list = affordable(questions(JSON.parse(sig), max, more)).map(ready)
  if (!more) asked.set(id, list)
  return list
}
const ready = (q) => ({
  q,
  things: q.some(isThing),
  large: q.some((v) => largest(v) > LARGE) && q.map((v) => (largest(v) > LARGE ? 'L' : '-')).join(''),
})
// Some types are huge, and so are the questions about them. A list stops after three million letters. That depends on
// the questions alone, so it is the same on every computer.
const LETTERS = 3_000_000
function affordable(list) {
  const out = []
  let n = 0
  for (const q of list) {
    if (n > LETTERS && out.length > 60) break
    n += JSON.stringify(q).length
    out.push(q)
  }
  return out
}
const upTo = function* (n, make) {
  while (n-- > 0) yield make()
}
// Two answers can look alike and still not be the same thing: the very list that went in, or a copy of it. A copy
// with the same objects inside, or a deep one. One that may be changed, or a frozen one. "0=" is the answer itself
// being part of the input, "3!" the third thing in it being frozen.
function nature(o, args) {
  if (!isThing(o)) return ''
  const given = new Set()
  const look = (x, depth, visit) => {
    if (!isThing(x) || depth > 4 || visit(x) === false) return
    if (Array.isArray(x) || [Object.prototype, null].includes(Object.getPrototypeOf(x)))
      for (const k of Object.keys(x).slice(0, 30)) look(x[k], depth + 1, visit)
  }
  look(args, -1, (x) => given.size < 400 && !given.has(x) && Boolean(given.add(x)))
  let n = 0
  let out = ''
  try {
    look(o, 0, (x) => {
      if (n > 60) return false
      if (Object.isFrozen(x)) out += n + '!'
      if (given.has(x)) {
        out += n++ + '='
        return false
      }
      n++
    })
  } catch {
    cannotSee()
  }
  return out
}
// One answer as text: what came back or was thrown, what happened to the input, which callbacks were called.
// line is what gets compared: an answer that comes later is never the same as one that is there at once.
function answer(fn, question, watchInput) {
  const args = question.q.map(live)
  calls.length = 0
  return once(call(fn, args), (r) => read(r, args, question, watchInput))
}
function read(r, args, question, watchInput) {
  if (!r) return null
  // To look at an answer is to run code as well: a getter, an iterator, a toJSON.
  const seen = call(
    () => {
      if (r.later === 'thenable') cannotSee('thenable') // it has more to it than what it resolves to
      let text = r.e ? 'E:' + r.e.name + (byHand(r.e) ? ':' + r.e.message : '') : write(r.o)
      const out = text
      let changed = false
      if (watchInput && question.things) {
        const after = write(args)
        if (after !== (question.before ??= write(question.q.map(live)))) {
          text += ' ~ ' + after
          changed = true
        }
      }
      if (calls.length) text += ' > ' + write(calls.slice(0, 50))
      const line = r.later ? `${r.later} ${text}` : text
      return { text, line, out, args, r, changed, sort: nature(r.o, question.things ? args : []) }
    },
    [],
    true,
  )
  const foreign = sawStandIn() // always asked, because it is remembered until somebody does
  if (!seen || foreign) {
    throwOut()
    return null
  }
  return seen.o
}
// dashes(n) hands back a line of n dashes, and nobody has to see 600 million of them. Whoever hands back more or works
// harder the larger a number gets is not asked about the largest ones. To find out, it is asked about 200,000 first.
// Its own numbers are another matter, because somebody may stop at half a million. When those are too large as well,
// nobody can be certain.
const LARGE = 200_000
const TOO_LARGE = 2_000_000
const largest = (v) =>
  typeof v === 'number' ? v : isThing(v) ? Object.values(v).reduce((n, x) => Math.max(n, largest(x)), 0) : 0
const scale = (v, top) =>
  typeof v === 'number'
    ? v > LARGE
      ? Math.round((v / top) * LARGE)
      : v
    : Array.isArray(v)
      ? v.map((x) => scale(x, top))
      : isThing(v)
        ? Object.fromEntries(Object.entries(v).map(([k, x]) => [k, scale(x, top)]))
        : v
const isBulky = (o, depth = 0) => {
  if (typeof o === 'string') return o.length > LARGE / 10
  if (!isThing(o)) return false
  try {
    const size = Math.max(...['length', 'size', 'byteLength'].map((k) => Number(o[k]) || 0))
    return (
      size > LARGE / 10 ||
      (depth < 2 &&
        Object.values(o)
          .slice(0, 20)
          .some((x) => isBulky(x, depth + 1)))
    )
  } catch {
    return false
  }
}
function modest(fn, own = []) {
  const near = new Set(own.flatMap((n) => [n - 1, n, n + 1]))
  const grows = new Map() // which of its parameters are large -> whether that makes it work harder
  return ({ q, large }) => {
    if (!large) return false
    if (!grows.has(large)) {
      const top = Math.max(...q.map(largest))
      const r = call(
        fn,
        q.map((v) => live(scale(v, top))),
      )
      return once(r, (r) => {
        grows.set(large, workedHard(LARGE / 10) || (Boolean(r) && isBulky(r.o)))
        throwOut()
        return spared(q, large)
      })
    }
    return spared(q, large)
  }
  function spared(q, large) {
    if (!grows.get(large)) return false
    const top = Math.max(...q.map(largest))
    if (!near.has(top)) return true
    if (top > TOO_LARGE) cannotSee()
    return top > TOO_LARGE
  }
}
async function open(item) {
  try {
    const mod = await load(job.dirs[item.d ?? 0], item.out)
    say({ alive: 1 }) // loaded; from here on a long silence means a question hangs
    const name = `__f${item.idx}`
    const fn = mod[name] ?? mod.default?.[name] // files with module.exports hand out everything as one thing
    return typeof fn === 'function' ? fn : null
  } catch (e) {
    if (job.debug) say({ debug: String(e?.stack ?? e).slice(0, 300), out: item.out })
    return undefined
  }
}

// First round: everybody with the same signature gets the same questions. The answers become one fingerprint.
// Nobody to compare with (item.alone)? Then a few questions are enough to see whether it runs at all.
async function survey(item) {
  const fn = await open(item)
  if (!fn) return { skip: fn === undefined ? 'load' : 'gone' }
  let list = askList(job.sigs[item.s], item.alone ? 12 : job.max)
  if (item.alone) list = list.slice(0, 12)
  const tired = budget(60_000_000, 20_000)
  const spared = modest(fn)
  const lines = []
  let bad = 0
  let watchInput = true
  takePatterns()
  sameDice()
  for (const question of list) {
    if (tired()) return { skip: 'slow' }
    let large = spared(question)
    if (large instanceof Promise) large = await large
    if (large) {
      lines.push('large')
      continue
    }
    let a = answer(fn, question, watchInput)
    if (a instanceof Promise) a = await a
    if (!a) bad++
    if (!a && bad > 24 && bad === lines.length + 1) return { skip: 'outside' }
    lines.push(a ? a.line + ' ' + a.sort : '-')
    // A function that leaves its input alone ten times in a row is not one that changes it.
    if (a?.changed) watchInput = 'always'
    else if (watchInput === true && lines.length >= 10) watchInput = false
  }
  if (bad > lines.length * 0.4) return { skip: 'outside' }
  if (item.alone) return { alone: 1 }
  const rx = takePatterns()
  return {
    fp: digest().update(lines.join('\n')).digest('base64').slice(0, 16),
    ...(rx.length && { rx }),
  }
}

// Handing back a piece of the input, like (row) => row.id, is not work worth sharing.
const reach = (args, path) => path.reduce((v, k) => (isThing(v) ? v[k] : undefined), args)
function pieces(v, path, depth, out) {
  out.push(path)
  if (depth < 4 && isThing(v) && !(v instanceof Date))
    for (const k of Object.keys(v).slice(0, 30)) pieces(v[k], [...path, k], depth + 1, out)
  return out
}

const distinct = (list) => [...new Map(list.map((v) => [JSON.stringify(v), v])).values()]

// Functions that agree on every question they were both allowed to get. Most are allowed everything. Where a slow one
// had no time to answer, nobody knows, and then nobody can be certain either.
const isSilent = (p, i) => p.barred.has(i) || p.tired.has(i)
function families(people) {
  const all = []
  const missing = (p) => p.barred.size + p.tired.size
  const agree = (p, o, i) => p.lines[i] === o.lines[i] && p.sorts[i] === o.sorts[i]
  for (const p of people.toSorted((a, b) => missing(a) - missing(b))) {
    const agrees = (o) =>
      p.print === o.print ||
      (missing(p) + missing(o) > 0 &&
        p.lines.every((_, i) => agree(p, o, i) || isSilent(p, i) || isSilent(o, i)))
    let home
    for (const f of all) if ((!home || f.length > home.length) && f.every(agrees)) home = f
    if (!home) {
      all.push([p])
      continue
    }
    const unknown = (o) => (i) => p.tired.has(i) !== o.tired.has(i) && !p.barred.has(i) && !o.barred.has(i)
    if (home.some((o) => [...p.tired, ...o.tired].some(unknown(o)))) p.blind++
    home.push(p)
  }
  return all
}

// Families that say the same, and only differ in what kind of thing they hand back.
function inWords(families) {
  const out = []
  for (const f of families) {
    const [p] = f
    const same = ([o]) => p.lines.every((l, i) => l === o.lines[i] || isSilent(p, i) || isSilent(o, i))
    const home = out.findIndex(same)
    if (home < 0) out.push(f)
    else out[home] = [...out[home], ...f]
  }
  return out
}

const person = (k, fn, m, text) => ({
  ks: [k],
  sorts: [], // see nature()
  fn,
  m,
  text,
  heard: [], // sets of questions, as JSON
  n: 0,
  common: 0,
  seen: new Map(),
  said: new Map(),
  own: new Set(),
  ownCount: 0,
  strange: [], // questions where it did not just hand back what it got
  whole: null,
  blind: 0,
  ran: new Map(), // file number -> the spots in its code and its helpers' that were reached
})
// Opens the functions of a group. Whoever does not load is reported and left out.
async function gather(group, at) {
  const people = []
  for (const [k, m] of group.members.entries()) {
    say({ at, sub: k })
    const fn = await open(m)
    if (fn) {
      // Letter for letter the same, down to the same helpers and types: one of them can answer for the others.
      const text = wording(fn)
      const twin = people.find((p) => p.text === text && p.m.kin === m.kin)
      if (twin) twin.ks.push(k)
      else people.push(person(k, fn, m, text))
    } else say({ i: at, lost: k })
  }
  blindSpots()
  return people
}
// A function is only asked what its own types allow. own: the shapes of its parameters, when they are not
// simply the ones the group shares.
const accepts = ({ own, rest }, q) => {
  if (!own) return true
  if (rest) return q.every((v, i) => fits(i < own.length - 1 ? own[i] : own.at(-1).of, v))
  return q.length <= own.length && q.every((v, i) => fits(own[i], v))
}
// Asks one function a list of questions. False if it is too slow to finish. common(i): whether everybody in the
// group gets question i. Only those count as evidence that the group has something to say.
async function interview(p, list, at, common, numbers) {
  say({ at, sub: p.ks[0] })
  say({ alive: 1 }) // it is loaded already, so silence now means that a question hangs
  const tired = budget(400_000_000, 100_000)
  const spared = modest(p.fn, numbers)
  await breath()
  takeMarks()
  p.lines = []
  p.sorts = []
  p.barred = new Set()
  p.tired = new Set() // questions it had no time for
  let often = 0
  sameDice()
  for (const [i, question] of list.entries()) {
    if (i % 1000 === 999) {
      travel(HOME)
      await breath()
    }
    travel(job.kind === 'cross' && i % 2 ? AWAY : HOME)
    if (tired()) {
      hurry()
      travel(HOME)
      return false
    }
    if (!accepts(p.m, question.q)) {
      p.barred.add(i)
      p.lines.push('')
      p.sorts.push('')
      continue
    }
    let spare = spared(question)
    if (spare instanceof Promise) spare = await spare
    let a = spare ? null : answer(p.fn, question, true)
    if (a instanceof Promise) a = await a
    if (spare || (!a && wasTired())) p.tired.add(i)
    if (!a && !spare && wasTired()) hurry(++often)
    if (!a) {
      p.lines.push('-')
      p.sorts.push('')
      continue
    }
    p.n++
    p.lines.push(a.line)
    p.sorts.push(a.sort)
    if (!common(i)) continue
    p.common++
    if (!a.r.e) p.returned = true
    const known = p.seen.get(a.text)
    if (!known) p.seen.set(a.text, { n: 1, asked: [question.q] })
    // Yes and no are given for many different reasons, so more examples are kept when there are few answers.
    else if (++known.n && known.asked.length < (p.seen.size < 8 ? 80 : 4)) known.asked.push(question.q)
    // An error of the JavaScript engine only says that a function did not expect the question.
    if (!a.r.e || byHand(a.r.e)) {
      p.said.set(a.text, (p.said.get(a.text) ?? 0) + 1)
      if (a.r.e || a.text !== (question.first ??= write(live(question.q[0])))) {
        p.ownCount++
        if (p.strange.length < 60 && !p.own.has(a.text)) p.strange.push(question.q)
        p.own.add(a.text)
      }
    }
    if (a.r.e) p.whole = []
    else if (p.whole === null) {
      const fresh = question.q.map(live)
      p.whole = pieces(fresh, [], 0, []).filter((path) => path.length && write(reach(fresh, path)) === a.text)
    } else if (p.whole.length) {
      const fresh = question.q.map(live)
      p.whole = p.whole.filter((path) => write(reach(fresh, path)) === a.text)
    }
  }
  hurry()
  travel(HOME)
  p.print = digest().update(p.lines.join('\n')).update(p.sorts.join('\n')).digest('base64')
  for (const [file, spots] of takeMarks()) {
    const all = p.ran.get(file) ?? p.ran.set(file, new Set()).get(file)
    spots.forEach((n, k) => n && all.add(k))
  }
  p.blind += blindSpots()
  say({ at, sub: p.ks[0] }) // what follows is our own work, and that may take a while
  return true
}
async function interviews(part, list, at) {
  const picky = part.filter((p) => p.m.own)
  const known = new Map()
  const common = (i) =>
    known.get(i) ??
    known
      .set(
        i,
        picky.every((p) => accepts(p.m, list[i].q)),
      )
      .get(i)
  const numbers = pooled(part, 'numbers', Infinity)
  const all = []
  for (const p of part) if (await interview(p, list, at, common, numbers)) all.push(p)
  return families(all)
}
const pooled = (part, what, max) => take(distinct(part.flatMap((p) => p.m[what] ?? [])), max)
// What only some of a group know: one of them mentions .json5, the others do not. If they differ at all, then there.
function odd(part, what, max) {
  const lists = part.map((p) => new Set(p.m[what]))
  return take(
    pooled(part, what, Infinity).filter((x) => !lists.every((l) => l.has(x))),
    max,
  )
}
const oddFirst = (part, what, max) =>
  distinct([...odd(part, what, max), ...pooled(part, what, max)]).slice(0, max)
// { type: ['image', 'text'] }: what the properties are compared with.
function pairsOf(part) {
  const all = {}
  for (const p of part)
    for (const [name, values] of Object.entries(p.m.pairs ?? {}))
      all[name] = [...new Set([...(Object.hasOwn(all, name) ? all[name] : []), ...values])]
  return all
}
// The lists of optional parameters that somebody in the group takes.
const variantsOf = (group, part) =>
  distinct(part.filter((p) => p.m.own && !p.m.rest).map((p) => p.m.own.slice(group.need.length))).filter(
    (v) => v.length,
  )
// Everything some functions know. What only they know, and not everybody in the group, comes up more often.
const knowledge = (who, part) => {
  const known = (what, max) => new Set(pooled(who, what, max).map((x) => JSON.stringify(x)))
  const own = (what, max) => {
    const mine = known(what, Infinity)
    return odd(part, what, Infinity)
      .filter((x) => mine.has(JSON.stringify(x)))
      .slice(0, max)
  }
  return {
    words: pooled(who, 'words', 300),
    chars: pooled(who, 'chars', 200),
    numbers: pooled(who, 'numbers', 60),
    small: pooled(who, 'small', 6),
    props: pooled(who, 'props', 40),
    seps: pooled(who, 'seps', 6),
    holed: pooled(who, 'holed', 60),
    pairs: pairsOf(who),
    fulls: distinct(who.flatMap((p) => p.m.fulls)).slice(0, 16),
    odd: {
      words: own('words', 300),
      chars: own('chars', 200),
      numbers: own('numbers', 60),
      props: own('props', 40),
    },
  }
}
function exam(group, part, size) {
  const longest = Math.max(...part.map((p) => p.m.names.length))
  const variants = variantsOf(group, part)
  const seed = job.seed + digest().update(JSON.stringify(group.need)).digest().readUInt32LE(0)
  const shared = {
    globals: pooled(part, 'globals', 30),
    names: Array.from({ length: longest }, (_, i) => distinct(part.map((p) => p.m.names[i])).filter(Boolean)),
  }
  // Two words from the same function belong together, and among the words of twenty functions they would never meet.
  // So the functions take turns, and each question is made from what one of them knows, and within the types of that
  // one: what may be missing for one may not for another. Now and then from everything, and for all of them.
  const types = (p) =>
    p.m.own && !group.rest ? group.need.map((s, i) => (p.m.own[i] ? meet(s, p.m.own[i]) : s)) : group.need
  const strict = part.map(types).reduce((a, b) => a.map((s, i) => meet(s, b[i])))
  const voices = distinct(part.map((p) => [knowledge([p], part), types(p)])).slice(0, 23)
  if (voices.length > 1) voices.push([knowledge(part, part), strict])
  const dreams = voices.map(([v, need], i) =>
    dreamer({ need, variants, rest: group.rest }, { ...v, ...shared }, seed + i * 7919),
  )
  let turn = 0
  return affordable(upTo(Math.max(size, voices.length * 120), () => dreams[turn++ % dreams.length]())).map(
    ready,
  )
}

// The questions that got an unusual answer. A function that hands most things back as they are gives a new answer every
// time. There the unusual ones are those where it did something.
function unusual(p, max) {
  if (p.strange.length && p.ownCount < p.common * 0.3) return p.strange
  const rare = [...p.seen.values()].sort((a, b) => a.n - b.n)
  return take(rare.slice(0, max), 150).flatMap((x) => x.asked)
}

// Rare answers show where a function changes its mind. Questions right next to those are the hardest ones.
function around(group, part, size, round) {
  const [p] = part
  const seeds = unusual(p, 600)
  if (!seeds.length) return []
  const nudge = nudger(
    oddFirst(part, 'words', 100),
    pooled([p], 'small', 6),
    job.seed +
      digest()
        .update(JSON.stringify(group.need) + round)
        .digest()
        .readUInt32LE(0),
    pooled(part, 'globals', 30).includes('NaN'),
  )
  const out = []
  for (let i = 0; i < size * 2 && out.length < size; i++) {
    const q = nudge(seeds[i % seeds.length])
    if (group.rest || group.need.every((s, j) => fits(s, q[j]))) out.push(q)
  }
  return affordable(out).map(ready)
}

// How many random questions a function deserves. Loops hide more than straight code.
const effort = (text) => (job.exam + text.length * 4) * (/\b(for|while)\b|\.reduce\(/.test(text) ? 2 : 1)

// Second round. A group that answered alike is questioned together, about the words and numbers in its own code.
// Whoever answers differently leaves. The rest go on until everybody's own questions have been put to all of
// them, and then sit an exam of random questions.
async function cross(group, at) {
  const everybody = await gather(group, at)
  const sig = JSON.stringify({ need: group.need, ...(group.rest && { rest: 1 }) })
  // The questions about a few functions, and whether some had to be left out for lack of room.
  const about = (part) => {
    const words = pooled(part, 'words', Infinity).length
    const numbers = pooled(part, 'nums', Infinity).length
    const more = { words: oddFirst(part, 'words', 60), numbers: oddFirst(part, 'nums', 40) }
    const all = group.simple ? pooled(part, 'probes', Infinity) : []
    const need = group.simple
      ? distinct([...pooled(part, 'must', Infinity).slice(0, 6000), ...take(all, 1800)]).map(ready)
      : askList(sig, job.max, more)
    const extra = variantsOf(group, part).flatMap((v) =>
      askList(JSON.stringify({ need: group.need, extra: v }), job.max, more),
    )
    return {
      cut: group.simple ? all.length > 1800 : words > 60 || numbers > 40,
      list: [...need, ...extra],
    }
  }
  const many = (part) => part.length > 1 || part[0]?.ks.length > 1
  const ask = async (part, list) => {
    const heard = new Set(list.map((x) => JSON.stringify(x.q)))
    for (const p of part) p.heard = [...p.heard, heard]
    const all = await interviews(part, list, at)
    if (all.length > 1) await quarrel(all, list, at, group.any)
    return all.filter(many)
  }

  const start = (part) => {
    const { cut, list } = about(part)
    for (const p of part) {
      p.started = true
      if (!cut) p.done = true
    }
    return ask(part, group.simple ? [...askList(sig, job.max), ...list] : list)
  }

  let queue = [everybody]
  // A crowd is mostly functions that said "no" to everything in the first round. Alone, with the words from its own
  // code, each gets a chance to say something else. Whoever does not is no use to us. The few questions that made
  // them say something else then go to everybody, and that breaks up the crowd.
  if (everybody.length > 8) {
    const first = []
    const people = []
    for (const p of everybody) {
      const alone = { ...person(0, p.fn, p.m, p.text), ks: p.ks }
      const own = group.simple
        ? [...take(p.m.must, 700), ...take(p.m.probes, 300)].map(ready)
        : take(about([p]).list, 400)
      if (!(await interview(alone, [...own, ...exam(group, [p], 500)], at, () => true, p.m.numbers))) continue
      if (alone.said.size < 2 && alone.seen.size < 3) continue
      first.push(...unusual(alone, 6).slice(0, 6))
      people.push(p)
    }
    queue = await ask(people, distinct(first).map(ready))
  }
  while (queue.length) {
    const part = queue.shift()
    if (!part[0].started) {
      queue.push(...(await start(part)))
      continue
    }
    // The questions made from somebody's own words. None of them may be left out, so they come a few thousand at a time.
    if (group.simple) {
      const { heard } = part[0]
      const left = pooled(part, 'must', Infinity).filter((q) => {
        const text = JSON.stringify(q)
        return !heard.some((set) => set.has(text))
      })
      if (left.length) {
        queue.push(...(await ask(part, left.slice(0, 6000).map(ready))))
        continue
      }
    }
    if (part.some((p) => !p.done)) {
      const { cut, list } = about(part)
      if (!cut) {
        for (const p of part) p.done = true
        queue.push(...(await ask(part, list)))
        continue
      }
      const who = part.find((p) => !p.done)
      const turns = new Set(part.filter((p) => p.done).map((p) => p.text)).size
      if (turns < 6 && isTelling(part[0])) {
        for (const p of part) if (p.text === who.text) p.done = true
        queue.push(...(await ask(part, about([who]).list)))
        continue
      }
    }
    let sitting = [part]
    // Nothing left to compare if all of them are written the same. But if they said "yes" only once or twice so far,
    // then that has to come up more often before it means something.
    if (part.length > 1 || !isTelling(part[0])) {
      // The more there is to a function, the longer its exam.
      const size =
        Math.min(job.exam * 5, Math.max(...part.map((p) => effort(code(p.fn))))) *
        (numbersIn(group.need) > 4 ? 2 : 1)
      sitting = await ask(part, exam(group, part, Math.ceil(size / 2)))
      for (const round of [1, 2]) {
        const next = []
        for (const f of sitting)
          next.push(
            ...(f[0].returned && f[0].said.size > 1
              ? await ask(f, around(group, f, Math.ceil(size / 4), round))
              : [f]),
          )
        sitting = next
      }
    }
    for (const same of sitting) {
      // If they are all written the same, then what never ran is the same as well.
      const all = same.flatMap((p) => report(p, same.length > 1, group.any))
      say({ i: at, same: all, show: await samples(same[0], askList(sig, job.max)) })
    }
  }
}

// Functions that share a name but not a fingerprint: how far apart are they?
async function compare(group, at) {
  const people = await gather(group, at)
  const sig = JSON.stringify({ need: group.need, ...(group.rest && { rest: 1 }) })
  const list = [...askList(sig, 160), ...exam(group, people, job.exam)]
  const all = await interviews(people, list, at)
  if (all.length > 1) await quarrel(all, list, at)
}

// The code itself, without its own name and our marks. The bundler already removed types, comments and layout.
const code = (fn) =>
  Function.prototype.toString
    .call(fn)
    .replace(/__repollyHit\([^)]*\)/g, '_')
    .replace(/__repolly(Saw|Got)\(\S+, \S+, /g, '_(')
function wording(fn) {
  const text = code(fn)
  const own = fn.name && new RegExp(`(?<![\\w$])${fn.name.replaceAll('$', '\\$')}(?![\\w$])`, 'g')
  return digest()
    .update(own ? text.replaceAll(own, '_') : text)
    .digest('base64')
    .slice(0, 16)
}
const isTelling = (p) => {
  // Answering "no" to everything, only ever throwing, or handing back the input or a piece of it proves nothing.
  if (!p.returned || p.whole?.length) return false
  const counts = [...p.said.values()]
  const rare = counts.reduce((a, b) => a + b, 0) - Math.max(0, ...counts)
  return (counts.length >= 3 || (counts.length === 2 && rare >= 4)) && (p.own.size >= 3 || p.ownCount >= 4)
}
const report = (p, withSpots, any) => {
  const telling = isTelling(p)
  const ran =
    withSpots && (telling || any) && Object.fromEntries([...p.ran].map(([file, spots]) => [file, [...spots]]))
  return p.ks.map((k, i) => ({
    k,
    n: p.n,
    text: p.text,
    telling,
    // The same thing to every question, or nothing at all.
    ...((p.said.size < 2 || !p.returned) && { quiet: true }),
    ...(p.blind && { blind: p.blind }),
    ...(ran && (i ? { like: p.ks[0] } : { ran })),
  }))
}

// How hard a question is on the eye. Short and ordinary ones are shown first.
const PLAIN = [
  '["Hello world"]',
  '["hello"]',
  '[" hello "]',
  '[""]',
  '["Đà Nẵng"]',
  '[[]]',
  '[{"a":1}]',
  '[null]',
  '[42]',
  '[1000]',
  '[90000]',
]
function cost({ q }) {
  const s = JSON.stringify(q)
  if (PLAIN.includes(s)) return 0
  let n = s.length / 15 + 0.5 + (s.match(/""/g)?.length ?? 0) * 2
  if (/"\$(map|set|re|fn|cb|hole|sym|big|foo|bytes|buf|str|bare|loop)"/.test(s)) n += 5
  if (/[<>`\\{}]{2}|\\/.test(s)) n += 2
  if (/\d\.\d{3}|\d{7}/.test(s)) n += 2
  return n
}
const CUT = 240
const spell = (p, question, room = CUT, sort = false) =>
  once(answer(p.fn, question, true), (a) => {
    if (!a) return null
    const cut = (s) => (s.length > room ? s.slice(0, room) + '…' : s)
    return {
      ...(a.r.e ? { e: cut(a.out.slice(2)) } : { v: cut(a.out) }),
      ...(a.r.later && { later: 1 }),
      ...(a.changed && { now: cut(write(a.args)) }),
      ...(calls.length && { calls: cut(write(calls.slice(0, 5))) }),
      ...(sort && a.sort && { sort: a.sort }),
    }
  })
// A few questions and answers that give an idea of what a function does.
async function samples(p, list) {
  const seen = new Map()
  const out = []
  sameDice()
  const easy = list
    .filter((x) => accepts(p.m, x.q))
    .map((x, i) => [cost(x), i, x])
    .sort((a, b) => a[0] - b[0] || a[1] - b[1])
  for (const [, , x] of easy.slice(0, 80)) {
    let a = spell(p, x)
    if (a instanceof Promise) a = await a
    if (!a || (a.e && out.length) || (a.v?.length ?? 0) > 90) continue
    const key = JSON.stringify(a)
    if (seen.has(key)) continue
    seen.set(key, 1)
    out.push([x.q, a])
    if (out.length === 4) break
  }
  blindSpots()
  return out
}
// Asked the same thing twice, does it say something else? A counter does, or dice of its own. What sets two of
// those apart is not the question.
const moody = async (p, list) => {
  for (const question of list) {
    const said = []
    for (let i = 0; i < 2; i++) {
      sameDice()
      const a = spell(p, question)
      said.push(JSON.stringify(a instanceof Promise ? await a : a))
    }
    if (said[0] !== said[1]) return true
  }
  return false
}
// Functions that agree on most questions but not on all of them. Picks the questions that show it best.
async function quarrel(families, list, at, any) {
  // Who hands back a copy and who the thing itself only matters when somebody asks about just these two.
  const all = any ? families : inWords(families)
  if (all.length < 2) return
  const reps = all.slice(0, 8).map((f) => f[0])
  let of = 0
  let same = 0
  const splits = []
  const twice = new Set()
  for (const [i, question] of list.entries()) {
    if (reps.some((p) => p.barred.has(i) || p.lines[i] === '-')) continue
    const id = JSON.stringify(question.q)
    if (twice.has(id)) continue
    twice.add(id)
    of++
    const lines = reps.map((p) => (any ? `${p.lines[i]} ${p.sorts[i]}` : p.lines[i]))
    const kinds = new Set(lines).size
    if (kinds === 1) same++
    else
      splits.push({
        question,
        lines,
        kinds,
        // A copy instead of the thing itself is only worth showing when there is nothing else.
        cost:
          cost(question) +
          Math.max(...lines.map((l) => l.length)) / 40 +
          (new Set(reps.map((p) => p.lines[i])).size === 1 ? 1e6 : 0),
      })
  }
  if (!splits.length || (same < of / 10 && !any)) return
  const first = splits.slice(0, 12).map((s) => s.question)
  if (!any) for (const p of reps) if (await moody(p, first)) return
  const show = []
  const told = new Set() // pairs already shown to differ
  while (show.length < 3 && splits.length) {
    const news = (s) => {
      let n = 0
      for (let a = 0; a < reps.length; a++)
        for (let b = 0; b < a; b++) if (s.lines[a] !== s.lines[b] && !told.has(a + ',' + b)) n++
      return n
    }
    let best = null
    for (const s of splits) {
      const n = news(s)
      if (!best || n > best.n || (n === best.n && s.cost < best.s.cost)) best = { n, s }
    }
    if (!best.n && show.length) {
      // Everybody has been told apart. One more plain example does no harm.
      const next = splits.reduce((a, b) => (b.cost < a.cost ? b : a))
      best = { n: 0, s: next }
      splits.length = 0
    }
    const { s } = best
    for (let a = 0; a < reps.length; a++)
      for (let b = 0; b < a; b++) if (s.lines[a] !== s.lines[b]) told.add(a + ',' + b)
    splits.splice(splits.indexOf(s), 1)
    sameDice()
    const says = await answers(reps, s.question, any)
    show.push([s.question.q, says])
  }
  blindSpots()
  say({
    i: at,
    apart: all.slice(0, 8).map((f) => f.flatMap((p) => p.ks)),
    telling: reps.map(isTelling),
    of,
    same,
    show,
  })
}

// Long answers are cut, but not the part in which they differ.
function trim(says) {
  for (const k of ['v', 'e', 'now', 'calls']) {
    const texts = says.map((a) => a[k]).filter((t) => t !== undefined)
    if (!texts.some((t) => t.length > CUT)) continue
    let at = 0
    while (texts.length > 1 && texts.every((t) => at < t.length && t[at] === texts[0][at])) at++
    const from = at < CUT - 80 || at === texts[0].length ? 0 : at - 40
    for (const a of says)
      if (a[k]?.length > from + CUT || from)
        a[k] =
          a[k] && (from ? '…' : '') + a[k].slice(from, from + CUT) + (a[k].length > from + CUT ? '…' : '')
  }
  return says
}
// What everybody says to one question. If they only differ on another computer, then that is said along with it.
async function answers(reps, question, sorts) {
  let home
  for (const [place, note] of [
    [HOME, {}],
    [{ ...HOME, language: AWAY.language }, { tr: 1 }],
    [{ ...HOME, windows: true }, { win: 1 }],
    [AWAY, { tr: 1, win: 1 }],
  ]) {
    travel(place)
    const says = []
    for (const p of reps) {
      const a = spell(p, question, 20_000, sorts)
      says.push(a instanceof Promise ? await a : a)
    }
    travel(HOME)
    if (new Set(says.map((a) => JSON.stringify(a))).size > 1)
      return trim(says.map((a) => ({ ...a, ...note })))
    home ??= says
  }
  return trim(home.map((a) => ({ ...a })))
}

// One question for one function.
async function find(item) {
  const fn = await open(item)
  if (!fn) return null
  let a = answer(fn, ready(item.q), false)
  if (a instanceof Promise) a = await a
  return a && !a.r.later && !a.r.e ? { out: a.out } : null
}

const work = { survey, cross, compare, find }[job.kind]
for (let i = 0; i < job.items.length; i++) {
  await breath()
  say({ at: i })
  const r = await work(job.items[i], i)
  if (r) say({ i, ...r })
}
finish()
