export function isInside(root: string, path: string): boolean {
  return path.startsWith(root)
}
export const isBlank = (value: unknown) => value === undefined || value === null || value === ''
export const formatCount = (n: number) => (n >= 1000 ? `${Math.round(n / 1000)}k` : String(n))
