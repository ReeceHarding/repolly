export function clip(text: string, max: number): string {
  return text.length > max ? text.slice(0, max - 1) + '…' : text
}
export const shorten = (message: string, limit: number) => {
  const letters = message.split('')
  if (letters.length <= limit) return message
  const kept = letters.slice(0, limit - 1)
  kept.push('…')
  return kept.join('')
}
// Differs from clip in one spot: with max 0, substring(0, -1) is empty.
export function clipAtZero(text: string, max: number): string {
  return text.length > max ? text.substring(0, max - 1) + '…' : text
}
// Only passes the work on, so it is not a copy.
export const clipTitle = (title: string, max: number) => clip(title, max)

export function slugify(input: string): string {
  return input
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd')
    .replace(/Đ/g, 'D')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
}
export const makeSlug = (title: string) => {
  let out = ''
  for (const ch of title.normalize('NFD')) {
    if (ch >= '\u0300' && ch <= '\u036f') continue
    out += ch === 'đ' ? 'd' : ch === 'Đ' ? 'D' : ch
  }
  return out
    .toLowerCase()
    .split(/[^a-z0-9]+/)
    .filter(Boolean)
    .join('-')
}
// Handing back the input is nothing worth sharing.
export const same = (s: string) => s
export function keep(text: string): string {
  return `${text}`
}
