export const capitals = (full: string) => {
  let out = ''
  for (const word of full.split(' ')) out += word.slice(0, 1).toUpperCase()
  return out
}
export const cutName = (s: string) => (s.length <= 12 ? s : `${s.substring(0, 12)}~`)
