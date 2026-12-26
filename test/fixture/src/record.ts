// Four ways to write the same thing, and one that looks alike but also takes arrays.
export function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}
export const isPlainObject = (v: unknown) => {
  if (!v || typeof v !== 'object') return false
  return !Array.isArray(v)
}
export function isDict(input: unknown): boolean {
  return Object(input) === input && typeof input !== 'function' && !(input instanceof Array)
}
export const isPayload = (p: any): boolean => !(p == null || typeof p !== 'object' || Array.isArray(p))

export const isObjectLike = (v: unknown) => typeof v === 'object' && v !== null

// Dice of its own, so it never says the same thing twice.
let seed = 1
const dice = () => ((seed = (seed * 48271) % 2147483647) / 2147483647)
export const pickOne = (list: string) => list[Math.floor(dice() * list.length)]
