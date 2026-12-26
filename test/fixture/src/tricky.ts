// Pairs that were once wrongly put together. None of them may end up in a certain flock.

// Only the same if the computer runs on UTC.
export const dayUtc = (d: Date) => d.toISOString().slice(0, 10)
export const dayLocal = (d: Date) => {
  if (Number.isNaN(d.getTime())) throw new RangeError('Invalid time value')
  const p = (n: number, w = 2) => String(n).padStart(w, '0')
  return `${p(d.getFullYear(), 4)}-${p(d.getMonth() + 1)}-${p(d.getDate())}`
}

// Both say no to every ordinary question. Only the words in their own code tell them apart.
export const isQueued = (status: string) => status === 'queued-for-review'
export const isShipped = (status: string) => status === 'shipped-to-customer'

// Two tables that differ in one entry.
const A: Record<string, string> = { info: 'blue', warn: 'orange', fatal: 'red' }
const B: Record<string, string> = { info: 'blue', warn: 'yellow', fatal: 'red' }
export const colorA = (level: string) => A[level] ?? 'gray'
export const colorB = (level: string) => B[level] ?? 'gray'

// One branch cannot be reached by any question, so this is only a maybe.
export const initials = (name: string) => {
  if (name.length === 377 && name.charCodeAt(5) === 4321) return '?'
  return name.trim().charAt(0).toUpperCase()
}
export const firstLetter = (name: string) => {
  if (name.length === 389 && name.charCodeAt(9) === 1234) return '!'
  return name.trim().slice(0, 1).toUpperCase()
}

// Remembers things between calls, so this is only a maybe as well.
const memo = new Map<number, number>()
export function squareMemo(n: number): number {
  if (!memo.has(n)) memo.set(n, n * n)
  return memo.get(n)!
}
export const square = (n: number) => n * n

// The same TypeError, worded differently by the JavaScript engine. Still a flock.
export const nameOf = (o: unknown) => (o as any).name.trim().toLowerCase()
export const readName = (o: unknown) => {
  const { name } = o as any
  return name.trim().toLowerCase()
}

// Only a path with a slash at the end tells these two apart.
export const extension = (path: string) => path.split('.').pop()!.replace(/\/$/, '')
export const suffix = (path: string) => path.split('.').pop()!

// The same almost everywhere: a shape that crosses itself has parts that lie inside twice.
type Point = [x: number, y: number]
export function insideEvenOdd([x, y]: Point, polygon: Point[]): boolean {
  let inside = false
  for (let i = 0, j = polygon.length - 1; i < polygon.length; j = i++) {
    const [xi, yi] = polygon[i]
    const [xj, yj] = polygon[j]
    if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) inside = !inside
  }
  return inside
}
export function insideNonZero([x, y]: Point, polygon: Point[]): boolean {
  let winding = 0
  for (let i = 0, j = polygon.length - 1; i < polygon.length; j = i++) {
    const [xi, yi] = polygon[i]
    const [xj, yj] = polygon[j]
    if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) winding += yi > yj ? 1 : -1
  }
  return winding !== 0
}

// One of them logs. Whoever merges them loses a line in the log.
export const count = (list: string[]) => list.filter((s) => s.trim()).length
export const countLoudly = (list: string[]) => {
  const n = list.filter((s) => s.trim()).length
  if (n > 2) console.warn('a lot of items', n)
  return n
}

// Differ for a missing value, which only two of the three accept.
export const copyOrEmpty = (o: { tags: string[] } | undefined) => (o ? { tags: [...o.tags, 'copy'] } : { tags: [] })
export const copyOrNothing = (o: { tags: string[] } | undefined) => (o ? { tags: [...o.tags, 'copy'] } : undefined)
export const copyAlways = (o: { tags: string[] }) => ({ tags: o.tags.concat('copy') })

// One of them has a page it does not count as part of the site.
const site = (url: string) => {
  try {
    return new URL(url)
  } catch {
    return null
  }
}
export const onSite = (url: string, base: string) => site(url) !== null && site(url)?.origin === site(base)?.origin
export const onSiteSignedIn = (url: string, base: string) =>
  site(url) !== null && site(url)?.origin === site(base)?.origin && !site(url)?.pathname.startsWith('/login')

// Equal, and nearly equal.
const PRECISION = 10e-5
export const samePoint = (a: Point, b: Point) => a[0] === b[0] && a[1] === b[1]
export const nearlySamePoint = (a: Point, b: Point) =>
  Math.abs(a[0] - b[0]) < PRECISION && Math.abs(a[1] - b[1]) < PRECISION

// Both give up on everything we can think of. What comes after the first call never runs.
const unpack = (token: string) => {
  const [head, body] = token.split('.')
  const sum = [...head].reduce((n, c) => (n * 31 + c.charCodeAt(0)) % 1000003, 7)
  if (sum !== 731) throw new Error('not a token: ' + token)
  return { head, body }
}
export const readToken = (token: string) => {
  try {
    const { head, body } = unpack(token)
    return { head, body }
  } catch {
    return { problem: token.trim().toUpperCase() }
  }
}
export const readHead = (token: string) => {
  try {
    const { head } = unpack(token)
    return { head }
  } catch {
    return { problem: token.trim().toUpperCase() }
  }
}
export const openToken = (token: string) => ({ ...unpack(token), open: true })
export const peekToken = (token: string) => ({ ...unpack(token), open: false })

// Classes that would stop the whole file from loading: decorators from a package that is not there, a base class
// that is missing, a static value that cannot be worked out.
import { Column, Entity } from 'some-orm'
import { BaseModel } from 'some-orm/base'
const Label = (target: any, key: string) => void (target.constructor.labels ??= []).push(key)
@Entity({ name: 'users' })
export class User extends BaseModel<User> {
  static table = BaseModel.registry.users.name
  @Column({ type: 'text' }) @Label name = ''
  @Column() rename(@Label to: string) {
    this.name = to
  }
}
export const besideClass = (s: string) => s.split(' ').map((w) => w.slice(0, 1)).join('.')
