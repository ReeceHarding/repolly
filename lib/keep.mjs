// Which copy to keep, when several do the same: the one others can already use, and that can do the most.
const HOME = /(^|\/)(shared|common|utils?|helpers?|lib|core)(\/|\.|$)/i
const PACKAGE = /(^|\/)(packages?|libs)\//i
const AWAY = /(^|\/)(scripts?|demo|sandbox|playground|webview|bench)(\/|$)/i
export function keep(fns) {
  const most = Math.max(...fns.map((f) => f.params.length))
  const names = Map.groupBy(fns, (f) => f.name)
  const score = (f) =>
    (f.exp ? 4 : 0) +
    (HOME.test(f.file) ? 2 : 0) +
    (PACKAGE.test(f.file) ? 1 : 0) -
    (AWAY.test(f.file) ? 2 : 0) +
    (f.params.length === most ? 1 : 0) +
    (f.params.some((p) => p.s.o || p.s.z) ? 0.5 : 0) +
    (2 * names.get(f.name).length) / fns.length // the name most people know it by
  return fns.reduce((a, b) =>
    score(b) > score(a) || (score(b) === score(a) && b.file.length < a.file.length) ? b : a,
  )
}
