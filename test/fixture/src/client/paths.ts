export function isInside(root: string, path: string): boolean {
  return path === root || path.startsWith(root + '/')
}
export const isBlank = (value: unknown) => value === undefined || value === null || (typeof value === 'string' && value.trim() === '')
export const formatCount = (n: number) => (n >= 1000 ? `${Math.round(n / 1000)}K` : String(n))
