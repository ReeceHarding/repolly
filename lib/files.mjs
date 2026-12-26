// Which files to read, and where an import points to. Nothing here runs code.
import { execFileSync } from 'node:child_process'
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs'
import { dirname, extname, join, relative, resolve } from 'node:path'
import ts from 'typescript'

export const slash = (p) => p.replaceAll('\\', '/')
const SKIP =
  /(^|\/)(node_modules|dist|build|out|compiled|vendor|vendored|third_party|__tests__|__mocks__|mocks|tests?|e2e|fixtures?|examples?|samples?|demos?|playgrounds?|docs?|storybook|stories|benchmarks?|\.[a-z][^/]*)\/|\.(test|spec|story|stories|mock|bench|d|config|min|gen|generated)\.[cm]?[jt]sx?$/i

const walk = (root, dir) =>
  readdirSync(dir, { withFileTypes: true }).flatMap((e) => {
    if (e.name === 'node_modules' || e.name.startsWith('.')) return []
    const path = join(dir, e.name)
    return e.isDirectory() ? walk(root, path) : [slash(relative(root, path))]
  })

// Everything git knows about, plus files not committed yet. Without git, everything outside node_modules.
const lists = new Map()
function everyFile(root) {
  if (lists.has(root)) return lists.get(root)
  let files
  try {
    files = execFileSync('git', ['-C', root, 'ls-files', '-co', '--exclude-standard', '-z'], {
      maxBuffer: 1 << 28,
      stdio: ['ignore', 'pipe', 'ignore'],
    })
      .toString()
      .split('\0')
      .filter(Boolean)
  } catch {
    files = walk(root, root)
  }
  lists.set(root, files)
  return files
}
export const forgetFiles = () => lists.clear()
// Data that code can import, and the settings that say where an import points to.
export const jsonFiles = (root) => everyFile(root).filter((f) => f.endsWith('.json'))
export const sourceFiles = (root) => everyFile(root).filter((f) => /\.[cm]?[jt]sx?$/.test(f) && !SKIP.test(f))

const EXTS = ['.ts', '.tsx', '.mts', '.cts', '.js', '.jsx', '.mjs', '.cjs', '.json']

// The files as they are on disk now. lib/diff.mjs makes another one: the files as they were at some commit.
export function disk() {
  const stats = new Map()
  return {
    read: (p) => readFileSync(p, 'utf8'),
    isFile: (p) => {
      if (!stats.has(p)) {
        let yes = false
        try {
          yes = statSync(p).isFile()
        } catch {}
        stats.set(p, yes)
      }
      return stats.get(p)
    },
  }
}
// './x.js' may really be './x.ts', './x/index.tsx' and so on.
function findFile(p, { isFile }) {
  if (isFile(p)) return p
  for (const e of EXTS) if (isFile(p + e)) return p + e
  const m = p.match(/^(.*)\.([cm]?)jsx?$/)
  if (m) for (const e of [`.${m[2]}ts`, '.tsx']) if (isFile(m[1] + e)) return m[1] + e
  for (const e of EXTS) if (isFile(join(p, 'index' + e))) return join(p, 'index' + e)
  return null
}
const isCode = (p) => EXTS.includes(extname(p)) && !/\.d\.[cm]?ts$/.test(p)

// Packages that live inside this repo: name -> folder and package.json.
function workspace(root) {
  const map = new Map()
  for (const f of everyFile(root)) {
    if (!/(^|\/)package\.json$/.test(f)) continue
    try {
      const json = JSON.parse(readFileSync(join(root, f), 'utf8'))
      if (json.name && !map.has(json.name)) map.set(json.name, { dir: join(root, dirname(f)), json })
    } catch {}
  }
  return map
}

// Paths a package.json "exports" entry can lead to, the ones meant for Node first.
function exported(json, sub) {
  const e = json.exports
  if (!e) return []
  const key = sub ? './' + sub : '.'
  let hit
  if (typeof e === 'string') hit = sub ? null : e
  else {
    hit = e[key]
    if (hit === undefined && !sub) hit = Object.keys(e)[0]?.startsWith('.') ? null : e
    if (hit === undefined && sub)
      for (const [k, v] of Object.entries(e)) {
        const [a, b] = k.split('*')
        if (b === undefined || !key.startsWith(a) || !key.endsWith(b)) continue
        const middle = key.slice(a.length, key.length - b.length)
        hit = JSON.parse(JSON.stringify(v).replaceAll('*', middle))
        break
      }
  }
  const last = /^(browser|react-native|worker|workerd|edge-light)$/
  const pick = (x) => {
    if (typeof x === 'string') return [x]
    if (!x || typeof x !== 'object') return []
    const keys = Object.keys(x).sort((a, b) => last.test(a) - last.test(b))
    return keys.flatMap((k) => pick(x[k]))
  }
  return pick(hit)
}
const toSource = (p) =>
  p.replace(/^\.?\/?(dist|build|lib|out)\//, 'src/').replace(/\.d\.[cm]?ts$|\.[cm]?js$/, '')

// tsconfig "paths", such as "@/*". Read without listing the files the config covers.
const configs = new Map()
function tsconfig(dir) {
  if (configs.has(dir)) return configs.get(dir)
  let out = null
  const file = ['tsconfig.json', 'jsconfig.json'].map((n) => join(dir, n)).find((p) => existsSync(p))
  if (file) {
    const read = (path, depth) => {
      if (depth > 4) return {}
      const { config } = ts.readConfigFile(path, (p) => readFileSync(p, 'utf8'))
      if (!config) return {}
      const base = {}
      for (const e of [config.extends ?? []].flat())
        if (e.startsWith('.')) {
          const next = [e, e + '.json']
            .map((x) => resolve(dirname(path), x))
            .find((x) => existsSync(x) && statSync(x).isFile())
          if (next) Object.assign(base, read(next, depth + 1))
        }
      const { paths, baseUrl } = config.compilerOptions ?? {}
      if (baseUrl) base.baseUrl = resolve(dirname(path), baseUrl)
      if (paths) Object.assign(base, { paths, from: dirname(path) })
      return base
    }
    try {
      out = read(file, 0)
    } catch {}
  }
  if (!out?.paths && !out?.baseUrl) {
    const up = dirname(dir)
    out = up === dir ? null : tsconfig(up)
  }
  configs.set(dir, out)
  return out
}

// Turns an import into a file inside this repo, or null when it comes from a package that is not here.
export function resolver(root, tree) {
  const packages = workspace(root)
  const known = new Map()
  const at = (p) => findFile(p, tree)
  const fromPackage = (id) => {
    const parts = id.split('/')
    const name = id.startsWith('@') ? parts.slice(0, 2).join('/') : parts[0]
    const w = packages.get(name)
    if (!w) return null
    const sub = id.slice(name.length + 1)
    const tries = exported(w.json, sub).flatMap((p) => [p, toSource(p)])
    if (sub) tries.push(sub, 'src/' + sub)
    else {
      const { source, main, module, types } = w.json
      tries.push(...[source, main, module, types].filter(Boolean).flatMap((p) => [p, toSource(p)]))
      tries.push('src/index', 'index')
    }
    for (const p of tries) {
      const r = at(join(w.dir, p))
      if (r && isCode(r)) return r
    }
    return null
  }
  const fromPaths = (id, dir) => {
    const c = tsconfig(dir)
    if (!c) return null
    for (const [pattern, targets] of Object.entries(c.paths ?? {})) {
      const [a, b] = pattern.split('*')
      if (b === undefined ? id !== pattern : !(id.startsWith(a) && id.endsWith(b))) continue
      const middle = b === undefined ? '' : id.slice(a.length, id.length - b.length)
      for (const t of targets) {
        const r = at(resolve(c.baseUrl ?? c.from, t.replace('*', middle)))
        if (r && isCode(r)) return r
      }
    }
    if (c.baseUrl && !id.startsWith('@')) {
      const r = at(resolve(c.baseUrl, id))
      if (r && isCode(r)) return r
    }
    return null
  }
  return (id, dir) => {
    const clean = id.replace(/\?.*$/, '')
    const key = clean.startsWith('.') ? resolve(dir, clean) : dir + '\0' + clean
    if (known.has(key)) return known.get(key)
    let r
    if (clean.startsWith('.') || clean.startsWith('/')) {
      r = at(resolve(dir, clean))
      if (r && !isCode(r)) r = null
    } else r = fromPackage(clean) ?? fromPaths(clean, dir)
    known.set(key, r)
    return r
  }
}
