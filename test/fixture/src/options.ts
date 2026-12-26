// The same function with a parameter that one of them may leave out.
export const head = (text: string, lines = 3) => text.split('\n').slice(0, lines).join('\n')
export const firstThree = (text: string) => text.split('\n').slice(0, 3).join('\n')
export function top(text: string, count: number): string {
  const all = text.split('\n')
  all.splice(count)
  return all.join('\n')
}

// Alike when called with a path alone, and two different things after that.
export const openWith = (path: string, retries?: number) => (retries === undefined ? path.trim().toUpperCase() : `${path.trim()} x${retries}`)
export const openAs = (path: string, mode?: string) => (mode === undefined ? path.trim().toUpperCase() : `${mode}:${path.trim()}`)

// The same with a note, but without one the first leaves a trace of it.
export const replyLoose = (id: string, note?: string) => ({ id: id.trim(), ok: id.length > 3, note })
export const replyTight = (id: string, note?: string) => ({ id: id.trim(), ok: id.length > 3, ...(note === undefined ? {} : { note }) })
