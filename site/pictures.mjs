// Makes the pictures for the README from the measurements. Needs Playwright and ffmpeg, like film.mjs:
//   node site/pictures.mjs                    all of them, into site/pictures
//   node site/pictures.mjs social portraits   some of them
//   node site/pictures.mjs --posts=posts.json --out=folder   one for each post in that file
import { execFileSync } from 'node:child_process'
import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { fetchRepo, repos } from '../bench/repos.mjs'
import { real } from '../lib/index.mjs'
import { cacheDir } from '../lib/lock.mjs'
import { fill, pageData } from '../lib/report.mjs'

const HERE = fileURLToPath(new URL('.', import.meta.url))
const args = process.argv.slice(2)
const OUT = args.find((a) => a.startsWith('--out='))?.slice(6) ?? join(HERE, 'pictures')
const wanted = args.filter((a) => !a.startsWith('--'))
const posts = args.find((a) => a.startsWith('--posts='))?.slice(8)
const want = (name) => !posts && (!wanted.length || wanted.includes(name))
mkdirSync(OUT, { recursive: true })

// The gallery: twelve projects, and what time it is there.
const GALLERY = [
  ['vscode', 12, 0.42],
  ['n8n', 17.5, 0.42],
  ['mermaid', 23.6, 0.42],
  ['cline', 18.7, 1.4],
  ['supabase', 6.6, 0.95],
  ['storybook', 19.6, 0.2],
  ['strapi', 23, 1.1],
  ['next.js', 10, 1.2],
  ['ai', 17.7, 0.3],
  ['twenty', 6.2, 0.9],
  ['excalidraw', 5.3, 1.1],
  ['astro', 14, 0.7],
]
const load = (id) => {
  const r = repos.find((x) => x.id === id)
  const file = join(cacheDir(real(fetchRepo(r))), 'index.json')
  if (!existsSync(file)) throw new Error(`${id} has not been measured yet: npm run bench -- ${id}`)
  return { ...pageData(JSON.parse(readFileSync(file, 'utf8'))), name: r.name }
}
const examples = JSON.parse(readFileSync(join(HERE, 'examples.json'), 'utf8'))
const bird = readFileSync(join(HERE, '../report/page.html'), 'utf8').match(
  /<symbol id="bird"[^>]*>(.*?)<\/symbol>/,
)[1]

const { chromium } = await import('playwright')
const browser = await chromium.launch({
  args: [
    '--use-gl=angle',
    '--use-angle=swiftshader',
    '--enable-unsafe-swiftshader',
    '--ignore-gpu-blocklist',
  ],
})
const file = join(OUT, 'page.html')
writeFileSync(
  file,
  fill(readFileSync(join(HERE, 'pictures.html'), 'utf8'), null).replace("/*BIRD*/''", () =>
    JSON.stringify(bird),
  ),
)
const take = async (kind, name, props, { dots, quality, as = 'webp' }) => {
  const page = await browser.newPage({ viewport: { width: 1280, height: 800 }, deviceScaleFactor: dots })
  page.on('pageerror', (e) => console.log('page:', e.message))
  await page.goto(pathToFileURL(file).href)
  await page.evaluate(() => Promise.all([...document.fonts].map((f) => f.load())))
  await page.evaluate(([k, p]) => show(k, p), [kind, props])
  const png = join(OUT, name + '.png')
  await page.locator('#picture').screenshot({ path: png })
  await page.close()
  if (as === 'png') return
  if (as === 'jpg') {
    execFileSync('ffmpeg', ['-y', '-v', 'error', '-i', png, '-q:v', '2', join(OUT, name + '.jpg')])
    return rmSync(png)
  }
  execFileSync('ffmpeg', [
    '-y',
    '-v',
    'error',
    '-i',
    png,
    '-c:v',
    'libwebp',
    '-quality',
    String(quality),
    '-compression_level',
    '6',
    join(OUT, name + '.webp'),
  ])
  rmSync(png)
  console.log(name)
}

if (want('portraits'))
  for (const [id, hour, yaw] of GALLERY) {
    const d = load(id)
    await take('portrait', id, { d, name: d.name, hour, yaw }, { dots: 1, quality: 78 })
  }
if (posts)
  for (const { id, project, ...p } of JSON.parse(readFileSync(posts, 'utf8')))
    await take('post', id, { d: load(project), ...p }, { dots: 1.25, as: 'jpg' })
const d = load('vscode')
if (want('social')) await take('social', 'social', { d }, { dots: 1, as: 'jpg' })
if (want('copies')) await take('copies', 'copies', { d }, { dots: 1.5, quality: 80 })
if (want('disagree')) await take('disagree', 'disagree', { d }, { dots: 1.5, quality: 80 })
if (want('diff'))
  await take('diff', 'diff', { d: load('ai'), diff: examples.diff }, { dots: 1.5, quality: 80 })
if (want('find')) await take('find', 'find', { d, ...examples.find }, { dots: 1.5, quality: 80 })
rmSync(file)
await browser.close()
