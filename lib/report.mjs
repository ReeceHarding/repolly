// The page with the results: one file that works offline and sends nothing anywhere.
import { readFileSync, writeFileSync } from 'node:fs'
import { basename } from 'node:path'
import { textReader } from './apart.mjs'
import { slash } from './files.mjs'
import { keep } from './keep.mjs'
import { answer, call, told, weight, worstFirst } from './print.mjs'

const HERE = new URL('../report/', import.meta.url)
const LINES = 60 // of one function
const WORDINGS = 6 // of one flock
const VIETNAMESE =
  ';unicode-range:U+0102-0103,U+0110-0111,U+0128-0129,U+0168-0169,U+01A0-01A1,U+01AF-01B0,U+0300-0301,U+0303-0304,U+0308-0309,U+0323,U+0329,U+1EA0-1EF9,U+20AB'
const FONTS = [
  ['Dela Gothic One', 400, 'dela-gothic-one'],
  ['Be Vietnam Pro', 400, 'be-vietnam-pro-400'],
  ['Be Vietnam Pro', 700, 'be-vietnam-pro-700'],
  ['JetBrains Mono', 400, 'jetbrains-mono-400'],
  ['JetBrains Mono', 700, 'jetbrains-mono-700'],
  ['JetBrains Mono', 400, 'jetbrains-mono-400-vi', VIETNAMESE], // one of our questions is about Đà Nẵng
  ['JetBrains Mono', 700, 'jetbrains-mono-700-vi', VIETNAMESE],
]
// Takes away the indentation all lines share.
function tidyText(text) {
  const lines = text.replaceAll('\t', '  ').split('\n')
  const depth = Math.min(
    ...lines
      .slice(1)
      .filter((l) => l.trim())
      .map((l) => l.match(/^ */)[0].length),
    99,
  )
  const out = lines.map((l, i) => (i ? l.slice(Math.min(depth, l.match(/^ */)[0].length)) : l.trimStart()))
  return out.length > LINES
    ? [...out.slice(0, LINES), `… ${out.length - LINES} more lines`].join('\n')
    : out.join('\n')
}
const place = (f) => [f.name, f.file, f.line, f.exp ? 1 : 0]

export function pageData(ix) {
  const by = new Map(ix.fns.map((f) => [f.i, f]))
  const read = textReader(ix.root)
  const code = (f) => {
    try {
      return tidyText(read(f))
    } catch {
      return '' // the file is gone
    }
  }
  // The different ways a function is written, the most common first. Its name and layout do not count.
  const wordings = (fns) => {
    const same = (f) =>
      code(f)
        .replaceAll(new RegExp(`(?<![\\w$])${f.name.replaceAll('$', '\\$')}(?![\\w$])`, 'g'), '_')
        .replace(/^export (default )?/, '')
        .replace(/[\s;,]+/g, '')
    const all = [...Map.groupBy(fns, same).values()].sort((a, b) => b.length - a.length)
    return {
      ways: all.length,
      code: all.slice(0, WORDINGS).map((l) => ({ n: l.length, at: place(l[0]), text: code(l[0]) })),
    }
  }
  return {
    name: ix.remote ?? basename(ix.root),
    url: ix.remote,
    sha: ix.sha,
    root: slash(ix.root),
    ran: ix.count.ran,
    asked: ix.count.asked,
    secs: Math.max(1, Math.round(ix.ms / 1000)),
    copies: ix.flocks.reduce((n, g) => n + g.copies, 0),
    maybe: ix.maybe.length,
    flocks: ix.flocks.map((g) => {
      const fns = g.fns.map((i) => by.get(i))
      const best = keep(fns)
      const names = [...Map.groupBy(fns, (f) => f.name)]
        .map(([name, l]) => [name, l.length])
        .sort((a, b) => b[1] - a[1])
      return {
        n: fns.length,
        names,
        asked: g.asked,
        best: place(best),
        at: fns.map(place),
        also: (g.also ?? []).map((i) => place(by.get(i))),
        wraps: (g.wraps ?? []).map((i) => place(by.get(i))),
        qa: g.show.map(([q, a]) => [call(names[0][0], q), answer(a)]),
        ...wordings(fns),
      }
    }),
    drift: worstFirst(ix.apart).map((q) => {
      const versions = q.versions.map((v) => v.map((i) => by.get(i)))
      return {
        name: versions[0][0].name,
        same: q.same,
        of: q.of,
        versions: versions.map((v) => ({ n: v.length, at: v.slice(0, 40).map(place), text: code(v[0]) })),
        show: q.show
          .toSorted((a, b) => weight(a) - weight(b))
          .map(([ask, answers]) => [call(versions[0][0].name, ask), told(answers)]),
      }
    }),
  }
}

// parts: extra pieces of the page, for the website.
export function page(data, parts = {}) {
  const fonts = FONTS.map(
    ([family, weight, file, range = '']) =>
      `@font-face{font-family:"${family}";font-weight:${weight};font-display:swap;src:url(data:font/woff2;base64,${readFileSync(new URL(`fonts/${file}.woff2`, HERE)).toString('base64')}) format("woff2")${range}}`,
  ).join('\n')
  const script = data
    ? JSON.stringify(data)
        .replaceAll('<', '\\u003c')
        .replaceAll('\u2028', '\\u2028')
        .replaceAll('\u2029', '\\u2029')
    : 'null'
  return readFileSync(new URL('page.html', HERE), 'utf8')
    .replace('/*FONTS*/', () => fonts)
    .replace('/*DATA*/null', () => script)
    .replace(/<!--SITE:(\w+)-->\n|\/\*SITE:(\w+)\*\/\n/g, (_, a, b) => parts[a ?? b] ?? '')
}
export function report(ix, file) {
  writeFileSync(file, page(pageData(ix)))
  return file
}
