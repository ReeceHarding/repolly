// Builds the website in docs/ from the measurements. Run `npm run bench` first.
//   npm run site
//   npm run site -- --out=/tmp/site cline vscode    a try with two of them, somewhere else
import {
  copyFileSync,
  existsSync,
  mkdirSync,
  readdirSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from 'node:fs'
import { join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { chosen, fetchRepo } from '../bench/repos.mjs'
import { real } from '../lib/index.mjs'
import { cacheDir } from '../lib/lock.mjs'
import { page, pageData } from '../lib/report.mjs'

const HERE = fileURLToPath(new URL('.', import.meta.url))
const args = process.argv.slice(2)
const repos = chosen(args)
const OUT = resolve(args.find((a) => a.startsWith('--out='))?.slice(6) ?? join(HERE, '../docs'))
rmSync(OUT, { recursive: true, force: true })
mkdirSync(join(OUT, 'data'), { recursive: true })
mkdirSync(join(OUT, 'licenses'))

// Code is only copied to the page when it is under MIT or Apache 2.0. Folders called "ee" have a licence of
// their own.
const free = (r, file) => /^(MIT|Apache-2\.0)$/.test(r.license) && !/(^|\/)ee\//.test(file)
const hide = (r, data) => {
  for (const c of [...data.flocks.flatMap((g) => g.code), ...data.drift.flatMap((q) => q.versions)])
    if (!free(r, (Array.isArray(c.at[0]) ? c.at[0] : c.at)[1])) c.text = null
  return data
}

const all = []
const names = new Map()
for (const r of repos) {
  const file = join(cacheDir(real(fetchRepo(r))), 'index.json')
  if (!existsSync(file)) {
    console.log(`${r.id} has not been measured yet: npm run bench -- ${r.id}`)
    process.exit(1)
  }
  const ix = JSON.parse(readFileSync(file, 'utf8'))
  const data = hide(r, { ...pageData({ ...ix, remote: r.repo, sha: r.sha }), root: '' })
  if (free(r, '')) {
    const papers = readdirSync(ix.root)
      .filter((f) => /^(licen[sc]e|notice)/i.test(f))
      .sort()
    if (!papers.some((f) => /^l/i.test(f))) throw new Error('no licence found in ' + r.id)
    writeFileSync(
      join(OUT, 'licenses', r.id + '.txt'),
      papers.map((f) => readFileSync(join(ix.root, f), 'utf8')).join('\n\n'),
    )
  }
  writeFileSync(join(OUT, 'data', r.id + '.json'), JSON.stringify(data))
  all.push({
    id: r.id,
    name: r.name,
    sha: r.sha,
    ran: data.ran,
    copies: data.copies,
    flocks: data.flocks.length,
    drift: data.drift.length,
  })
  for (const g of data.flocks)
    for (const [name] of g.at) {
      const e = names.get(name) ?? { n: 0, repos: new Set() }
      e.n++
      e.repos.add(r.id)
      names.set(name, e)
    }
}
const parts = Object.fromEntries(
  readFileSync(join(HERE, 'parts.html'), 'utf8')
    .split(/^<!--PART:(\w+)-->\n/m)
    .slice(1)
    .reduce((out, x, i, list) => (i % 2 ? out : [...out, [x, list[i + 1]]]), []),
)
const js = (x) => JSON.stringify(x).replaceAll('<', '\\u003c')
const often = [...names]
  .map(([name, e]) => [name, e.n, e.repos.size])
  .sort((a, b) => b[1] - a[1])
  .slice(0, 12)
parts.SCRIPT = parts.SCRIPT.replace('/*LIVE*/[]', () =>
  js(JSON.parse(readFileSync(join(HERE, 'live.json'), 'utf8'))),
)
  .replace('/*ALL*/[]', () => js(all))
  .replace('/*NAMES*/[]', () => js(often))

let html = page(null, parts)
const swap = (from, to) => {
  if (!html.includes(from)) throw new Error('not found in report/page.html: ' + from)
  html = html.replace(from, () => to)
}
swap(
  '<title>repolly</title>',
  `<title>repolly: this function already exists</title>
<meta name="description" content="Runs the functions in your JavaScript or TypeScript repo and compares their answers. Finds copies, copies that drifted apart, and what a change really changed.">
<meta property="og:title" content="This function already exists">
<meta property="og:description" content="repolly runs the functions in your repo and compares their answers.">
<meta property="og:image" content="https://datonefeed.github.io/repolly/social.png">
<meta name="twitter:card" content="summary_large_image">`,
)
swap('<h1 id="head"></h1>', '<h2 id="head"></h2>')
const shown = repos.filter((r) => free(r, '')).map((r) => `<a href="licenses/${r.id}.txt">${r.name}</a>`)
swap(
  '<p><a href="https://github.com/datonefeed/repolly">github.com/datonefeed/repolly</a></p>',
  `<p>The code on this page belongs to the projects it comes from, and is shown under their licences: ${shown.slice(0, -1).join(', ')} and ${shown.at(-1)}. The 50 functions you can talk to are from Cline, and only their type annotations were taken out.</p>
<p><a href="https://github.com/datonefeed/repolly">github.com/datonefeed/repolly</a></p>`,
)
writeFileSync(join(OUT, 'index.html'), html)
if (existsSync(join(HERE, 'social.png'))) copyFileSync(join(HERE, 'social.png'), join(OUT, 'social.png'))
writeFileSync(join(OUT, '.nojekyll'), '')

const sum = (k) => all.reduce((n, r) => n + r[k], 0)
const n = (x) => x.toLocaleString('en-US')
console.log(
  `${all.length} projects: ${n(sum('ran'))} functions ran, ${n(sum('copies'))} are copies (${((100 * sum('copies')) / sum('ran')).toFixed(1)}%), ${n(sum('flocks'))} flocks, ${n(sum('drift'))} drifted.`,
)
for (const [name, k, r] of often) console.log(`  ${name}: ${k} in ${r} projects`)
