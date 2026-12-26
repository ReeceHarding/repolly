// Works out which top-level statements, in which files, the functions we want to ask really need. The rest is left
// out before esbuild sees it. In a big project that is most of the code, and most of what can go wrong while loading.

// wanted: [[path, names]]. Gives path -> { statements, imports, exports, stars }: what has to stay, or null for a file
// that has to stay as it is.
export function needs({ mods, resolveImport }, wanted) {
  const all = new Map()
  const at = (path) => {
    if (all.has(path)) return all.get(path)
    const o = mods.outline(path)
    if (!o) return null
    const file = {
      o,
      path,
      statements: new Set(),
      imports: new Set(),
      exports: new Map(), // name -> { from, name }, with from only for something that is passed on
      stars: new Set(),
      seen: new Set(),
      asked: new Set(),
    }
    all.set(path, file)
    if (o.whole) for (const from of o.from) everything(follow(from, o.dir))
    return file
  }
  const follow = (from, dir) => {
    const path = resolveImport(from, dir)
    return path && /\.[cm]?[jt]sx?$/.test(path) ? path : null
  }
  // The graph is deep, so it is walked with a list of things to do and not with calls in calls.
  const todo = []
  const everything = (path) => path && todo.push([offerAll, path])
  const offerAll = (path) => {
    const file = at(path)
    if (!file || file.o.whole || file.all) return
    file.all = true
    for (const name of [...file.o.exported, ...file.o.exports.keys()]) todo.push([offer, path, name])
    for (const from of file.o.stars) {
      file.stars.add(from)
      everything(follow(from, file.o.dir))
    }
  }
  const offers = (path, name, seen = new Set()) => {
    const file = path && !seen.has(path) && at(path)
    if (!file) return false
    seen.add(path)
    const { o } = file
    if (o.whole || o.exported.has(name) || o.exports.has(name)) return true
    return o.stars.some((from) => offers(follow(from, o.dir), name, seen))
  }
  // Somebody imports this name from this file.
  const offer = (path, name) => {
    const file = at(path)
    if (!file || file.o.whole || file.asked.has(name)) return
    file.asked.add(name)
    const { o } = file
    const e = o.exports.get(name)
    if (e) {
      file.exports.set(name, e)
      if (!e.from) return todo.push([use, path, e.name])
      const next = follow(e.from, o.dir)
      if (next) e.name === '*' ? everything(next) : todo.push([offer, next, e.name])
    } else if (o.exported.has(name)) todo.push([use, path, name])
    else
      for (const from of o.stars) {
        const next = follow(from, o.dir)
        if (next && !offers(next, name)) continue
        file.stars.add(from)
        if (next) todo.push([offer, next, name])
      }
  }
  // This name is used in the file itself.
  const use = (path, name) => {
    const file = at(path)
    if (!file || file.o.whole || file.seen.has(name)) return
    file.seen.add(name)
    const { o } = file
    const [space, part] = name.split('.')
    if (part !== undefined) {
      file.imports.add(space)
      const next = follow(o.imports.get(space).from, o.dir)
      if (next) todo.push([offer, next, part])
      return
    }
    if (o.declared.has(name)) o.declared.get(name).forEach((i) => keep(path, file, i))
    else if (o.imports.has(name)) {
      file.imports.add(name)
      const i = o.imports.get(name)
      const next = follow(i.from, o.dir)
      if (next) i.name === '*' ? everything(next) : todo.push([offer, next, i.name])
    }
    o.touched.get(name)?.forEach((i) => keep(path, file, i))
  }
  const keep = (path, file, i) => {
    if (file.statements.has(i)) return
    file.statements.add(i)
    for (const name of file.o.uses[i]) todo.push([use, path, name])
  }

  for (const [path, names] of wanted) for (const name of names) todo.push([use, path, name])
  while (todo.length) {
    const [step, ...args] = todo.pop()
    step(...args)
  }
  return new Map(
    [...all].map(([path, file]) => [
      path,
      file.o.whole
        ? null
        : { statements: file.statements, imports: importLines(file), exports: exportLines(file) },
    ]),
  )
}

const quote = JSON.stringify
const importLines = ({ o, imports }) =>
  [...imports].map((name) => {
    const i = o.imports.get(name)
    if (i.name === '*') return `import * as ${name} from ${quote(i.from)}`
    return `import { ${i.name} as ${name} } from ${quote(i.from)}`
  })
const exportLines = ({ exports, stars }) => [
  ...[...exports].map(([name, e]) => {
    if (e.from && e.name === '*') return `export * as ${name} from ${quote(e.from)}`
    return `export { ${e.name} as ${name} }${e.from ? ` from ${quote(e.from)}` : ''}`
  }),
  ...[...stars].map((from) => `export * from ${quote(from)}`),
]
