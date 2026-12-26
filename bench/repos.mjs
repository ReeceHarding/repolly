// The repositories everything is measured on, each at one fixed commit.
import { execFileSync } from 'node:child_process'
import { existsSync, mkdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'

export const HERE = fileURLToPath(new URL('.', import.meta.url))
export const repos = JSON.parse(readFileSync(join(HERE, 'repos.json'), 'utf8'))
const git = (dir, ...a) =>
  execFileSync('git', ['-C', dir, ...a], { stdio: ['ignore', 'pipe', 'ignore'], maxBuffer: 1 << 28 })
    .toString()
    .trim()

export function fetchRepo(r) {
  const dir = join(HERE, '.repos', r.id)
  if (existsSync(join(dir, '.git')) && git(dir, 'rev-parse', 'HEAD') === r.sha) return dir
  mkdirSync(dir, { recursive: true })
  git(dir, 'init', '-q')
  git(dir, 'config', 'core.longpaths', 'true')
  git(dir, 'fetch', '-q', '--depth', '1', `https://github.com/${r.repo}.git`, r.sha)
  git(dir, 'checkout', '-q', '--force', 'FETCH_HEAD')
  return dir
}
// Names from the command line, or all of them.
export function chosen(args) {
  const want = args.filter((a) => !a.startsWith('--'))
  const unknown = want.filter((w) => !repos.some((r) => r.id === w))
  if (unknown.length) {
    console.log(`No such repo: ${unknown.join(', ')}. Pick from: ${repos.map((r) => r.id).join(', ')}`)
    process.exit(1)
  }
  return want.length ? repos.filter((r) => want.includes(r.id)) : repos
}
export const label = (f) => `${f.name} ${f.file}:${f.line}`
