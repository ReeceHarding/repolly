// Plays the file an agent just wrote: one function that was already there, and one that is really new.
export function cutLabel(label: string, size: number): string {
  if (label.length <= size) return label
  return label.slice(0, size - 1).concat('…')
}
export const shout = (s: string) => s.toUpperCase() + '!!!'
