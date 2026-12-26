// Functions that look like the same thing but do not give the same answers. Often a fix that reached one copy
// and not the other.
import { readFileSync } from 'node:fs'
import { join } from 'node:path'

const NAMES = 400 // more than enough to fill a page
const words = (text) => text.match(/[\w$]+|[^\s\w$]/g) ?? []

// How much of the text two functions share, from 0 to 1.
export function likeness(a, b) {
  const left = Map.groupBy(words(a), (w) => w)
  let both = 0
  let n = 0
  for (const l of left.values()) n += l.length
  const right = words(b)
  for (const w of right) if (left.get(w)?.pop() !== undefined) both++
  return (2 * both) / (n + right.length || 1)
}

export function textReader(root) {
  const files = new Map()
  return (f) => {
    if (!files.has(f.file)) files.set(f.file, readFileSync(join(root, f.file), 'utf8').split('\n'))
    return files
      .get(f.file)
      .slice(f.line - 1, f.end)
      .join('\n')
  }
}

// Same name, called with the same things, different fingerprints: [{ n, fns }]. One function per flock is enough.
export function namesakes(fns, flocks) {
  const flock = new Map()
  flocks.forEach((g, i) => [...g.fns, ...(g.also ?? []), ...(g.wraps ?? [])].forEach((f) => flock.set(f, i)))
  const out = []
  for (const list of Map.groupBy(fns, (f) => f.name).values()) {
    if (list.length < 2) continue
    const forms = Map.groupBy(
      list.flatMap((f) => f.forms.map((form) => ({ f, ...form }))),
      (x) => x.sig,
    )
    for (const same of forms.values()) {
      const seen = new Set()
      const reps = same.filter(({ f, fp }) => {
        const k = flock.has(f.i) ? 'flock ' + flock.get(f.i) : (fp ?? f.i)
        return !seen.has(k) && seen.add(k)
      })
      if (reps.length > 1) out.push({ n: same[0].n, fns: reps.slice(0, 8).map((x) => x.f) })
    }
  }
  return out.sort((a, b) => b.fns.length - a.fns.length).slice(0, NAMES)
}

// Keeps the ones worth a look: the same name, or nearly the same text in another file, and answers that say
// something. Two lookalikes in one file are usually meant to differ.
export function worthALook(list, by, flocks, text) {
  // A function with an option can be in two flocks. The bigger one comes first.
  const home = new Map()
  for (const g of flocks)
    for (const i of [...g.fns, ...(g.also ?? [])])
      if (!home.has(i)) home.set(i, [...g.fns, ...(g.also ?? [])])
  const all = []
  for (const q of list) {
    if (q.telling.filter(Boolean).length < 2) continue
    const reps = q.versions.map((l) => by.get(l[0]))
    const oneName = reps.every((f) => f.name === reps[0].name)
    const like = Math.min(...reps.slice(1).map((f) => likeness(text(reps[0]), text(f))))
    if (!oneName && (like < 0.75 || new Set(reps.map((f) => f.file)).size < reps.length)) continue
    if (q.same < q.of / 2 && like < 0.75) continue
    // A version is everybody who gives those answers, not just the one that was asked. The most common comes first.
    const versions = q.versions.map((l) =>
      [...new Set(l.flatMap((i) => home.get(i) ?? [i]))].sort((a, b) => a - b),
    )
    const order = versions
      .map((_, k) => k)
      .sort((a, b) => versions[b].length - versions[a].length || versions[a][0] - versions[b][0])
    all.push({
      versions: order.map((k) => versions[k]),
      of: q.of,
      same: q.same,
      like: Math.round(like * 100),
      show: q.show.map(([ask, answers]) => [ask, order.map((k) => answers[k])]),
      score: q.same / q.of + like + (oneName ? 0.5 : 0),
    })
  }
  // The same functions can meet more than once. Keep the meeting with the most of them, then the closest one.
  const out = []
  const met = new Set()
  for (const q of all.sort((a, b) => b.versions.length - a.versions.length || b.score - a.score)) {
    const pairs = q.versions.flatMap((a, i) =>
      q.versions.slice(i + 1).map((b) => [a[0], b[0]].sort((x, y) => x - y).join()),
    )
    if (pairs.every((p) => met.has(p))) continue
    pairs.forEach((p) => met.add(p))
    out.push(q)
  }
  return out.sort((a, b) => b.score - a.score).map(({ score: _, ...q }) => q)
}
