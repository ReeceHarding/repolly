// Rewrites a file before anything in it runs, by editing the text and never by printing it anew:
//   1. top-level statements that nobody needs are left out (lib/needs.mjs),
//   2. everything that happens while the file loads gets a safety net,
//   3. every loop counts its rounds, so that an endless one is noticed after the same number of them everywhere,
//   4. there is a mark wherever the code can take another turn, so that we know afterwards what never ran.
import ts from 'typescript'

const K = ts.SyntaxKind
const LAZY = new Map([
  [K.AmpersandAmpersandToken, 'and'],
  [K.AmpersandAmpersandEqualsToken, 'and'],
  [K.BarBarToken, 'or'],
  [K.BarBarEqualsToken, 'or'],
  [K.QuestionQuestionToken, 'missing'],
  [K.QuestionQuestionEqualsToken, 'missing'],
])
// Yes-or-no questions the code asks: a === b, /x/.test(s), list.includes(x). What typeof says and whether something is
// there at all is left to the types.
const COMPARES = new Set([
  K.EqualsEqualsEqualsToken,
  K.ExclamationEqualsEqualsToken,
  K.EqualsEqualsToken,
  K.ExclamationEqualsToken,
  K.LessThanToken,
  K.GreaterThanToken,
  K.LessThanEqualsToken,
  K.GreaterThanEqualsToken,
  K.InKeyword,
  K.InstanceOfKeyword,
])
const EQUALS = new Set([K.EqualsEqualsEqualsToken, K.EqualsEqualsToken])
const DIFFERS = new Set([K.ExclamationEqualsEqualsToken, K.ExclamationEqualsToken])
const nothing = (n) =>
  ts.isTypeOfExpression(n) ||
  [K.NullKeyword, K.TrueKeyword, K.FalseKeyword].includes(n.kind) ||
  (ts.isIdentifier(n) && n.text === 'undefined')
const ASKS = /^(test|includes|startsWith|endsWith|has|hasOwn|every|some|is[A-Z]\w*)$/
function isCheck(n) {
  if (ts.isBinaryExpression(n))
    return COMPARES.has(n.operatorToken.kind) && !nothing(n.left) && !nothing(n.right)
  if (!ts.isCallExpression(n)) return false
  const f = n.expression
  const name = ts.isIdentifier(f) ? f.text : ts.isPropertyAccessExpression(f) ? f.name.text : ''
  return ASKS.test(name)
}
// The answers of a check that need no luck: 1 for no, 2 for yes, 3 for both. x === 'a' says no to nearly everything,
// so if it never does, then the types or the lines before it leave x no choice. And nothing is asked more often than ''
// and [], so x.length > 0 can be expected to say both.
function easy(n) {
  if (!ts.isBinaryExpression(n)) return 0
  const op = n.operatorToken.kind
  const sides = [n.left, n.right]
  if (op === K.InKeyword || op === K.InstanceOfKeyword) return 1
  if (
    sides.some((x) => ts.isNumericLiteral(x) && x.text === '0') &&
    sides.some((x) => ts.isPropertyAccessExpression(x) && /^(length|size)$/.test(x.name.text))
  )
    return 3
  if (!sides.some(written)) return 0
  return EQUALS.has(op) ? 1 : DIFFERS.has(op) ? 2 : 0
}
const written = (x) =>
  ts.isStringLiteralLike(x) ||
  ts.isNumericLiteral(x) ||
  (ts.isPropertyAccessExpression(x) && ts.isIdentifier(x.expression) && /^[A-Z]/.test(x.expression.text))
// a && b.trim() ? x : y. Nothing else would show that b.trim() was never empty.
function decides(n) {
  if (!ts.isCallExpression(n)) return false
  let p = n.parent
  const up = () => {
    while (
      ts.isParenthesizedExpression(p) ||
      (ts.isPrefixUnaryExpression(p) && p.operator === K.ExclamationToken)
    ) {
      n = p
      p = p.parent
    }
  }
  up()
  if (!ts.isBinaryExpression(p) || !LAZY.has(p.operatorToken.kind)) return false
  if (p.left === n && p.operatorToken.kind === K.AmpersandAmpersandToken) return true
  while (ts.isBinaryExpression(p) && LAZY.has(p.operatorToken.kind)) {
    n = p
    p = p.parent
    up()
  }
  return (ts.isConditionalExpression(p) && p.condition === n) || ts.isIfStatement(p)
}
// Tables that something is looked up in: what is imported, and objects written down in this file.
function tablesOf(src) {
  const names = new Set()
  const plain = (x) => {
    while (ts.isAsExpression(x) || ts.isSatisfiesExpression(x) || ts.isParenthesizedExpression(x))
      x = x.expression
    return x
  }
  const walk = (n) => {
    if (ts.isImportSpecifier(n) || ts.isImportClause(n)) n.name && names.add(n.name.text)
    if (ts.isVariableDeclaration(n) && ts.isIdentifier(n.name) && n.initializer)
      if (ts.isObjectLiteralExpression(plain(n.initializer))) names.add(n.name.text)
    ts.forEachChild(n, walk)
  }
  walk(src)
  // TABLE[word], where something could come out. Not TABLE[word] = 1, not TABLE[word](), and not in the middle of a?.b.
  return (n) => {
    if (!ts.isElementAccessExpression(n)) return false
    const by = n.argumentExpression
    if (ts.isStringLiteralLike(by) || ts.isNumericLiteral(by)) return false
    const from = plain(n.expression)
    if (!ts.isObjectLiteralExpression(from) && !(ts.isIdentifier(from) && names.has(from.text))) return false
    const p = n.parent
    if (ts.isOptionalChain(n) && ts.isOptionalChain(p) && p.expression === n) return false
    if (
      ts.isBinaryExpression(p) &&
      p.left === n &&
      p.operatorToken.kind >= K.FirstAssignment &&
      p.operatorToken.kind <= K.LastAssignment
    )
      return false
    return !(
      (ts.isCallExpression(p) && p.expression === n) ||
      ts.isTaggedTemplateExpression(p) ||
      ts.isDeleteExpression(p) ||
      ts.isPostfixUnaryExpression(p) ||
      (ts.isPrefixUnaryExpression(p) && [K.PlusPlusToken, K.MinusMinusToken].includes(p.operator)) ||
      ((ts.isForOfStatement(p) || ts.isForInStatement(p)) && p.initializer === n) ||
      (ts.isArrayLiteralExpression(p) && ts.isBinaryExpression(p.parent) && p.parent.left === p)
    )
  }
}
// a > b in a function that puts two things in order. They are never equal, when what is sorted never repeats.
function orders(n) {
  let f = n.parent
  while (f && !ts.isFunctionLike(f)) f = f.parent
  const names = f?.parameters.map((p) => p.name.getText()) ?? []
  return (
    names.length === 2 &&
    ts.isBinaryExpression(n) &&
    /^[<>]$/.test(n.operatorToken.getText()) &&
    names.includes(n.left.getText()) &&
    names.includes(n.right.getText())
  )
}
// Its answer decides something, or is handed back.
function matters(n) {
  if (orders(n)) return false
  let p = n.parent
  while (
    ts.isParenthesizedExpression(p) ||
    (ts.isPrefixUnaryExpression(p) && p.operator === K.ExclamationToken)
  ) {
    n = p
    p = p.parent
  }
  return (
    (ts.isBinaryExpression(p) && LAZY.has(p.operatorToken.kind)) ||
    (ts.isConditionalExpression(p) && p.condition === n) ||
    ts.isIfStatement(p) ||
    ts.isReturnStatement(p) ||
    ts.isVariableDeclaration(p) ||
    (ts.isArrowFunction(p) && p.body === n)
  )
}
const nameOf = (n) => {
  if (n.name && ts.isIdentifier(n.name)) return n.name.text
  const p = n.parent
  if (p && ts.isVariableDeclaration(p) && ts.isIdentifier(p.name)) return p.name.text
  return ''
}

// Gives { text, spots }. id is the number of the file. Spot number k is written as __repollyHit(id, k), and
// spots[k] is [kind, the spot of the function it is in, start, end, name of a function]. Start and end are
// places in the original text. stays: which statements stay, and the import and export lines that go with them.
export function prepare(src, id, stays) {
  const { text } = src
  const looksUp = tablesOf(src)
  // Where several changes meet, the ends come before the beginnings, and the innermost end first.
  const edits = []
  const begin = (pos, add) => edits.push({ pos, add, order: edits.length })
  const end = (pos, add) => edits.push({ pos, add, order: -edits.length, ends: 1 })
  const drop = (pos, next, add = '') => edits.push({ pos, add, next, order: edits.length })
  const start = (n) => n.getStart(src)

  // ---- 1.
  const statements = src.statements.filter((_, i) => !stays || stays.statements.has(i))
  if (stays)
    for (const [i, n] of src.statements.entries()) if (!stays.statements.has(i)) drop(n.pos, n.end, ';')

  // ---- 2. Some files blow up while loading, say because DATABASE_URL is not set. With a net around every
  // statement the functions next to it can still be asked.
  const harmless = (n) =>
    ts.isArrowFunction(n) ||
    ts.isFunctionExpression(n) ||
    ts.isClassExpression(n) ||
    ts.isStringLiteralLike(n) ||
    ts.isNumericLiteral(n) ||
    ts.isRegularExpressionLiteral(n) ||
    [K.TrueKeyword, K.FalseKeyword, K.NullKeyword].includes(n.kind)
  const waits = (n) =>
    ts.isAwaitExpression(n) ||
    (ts.isForOfStatement(n) && Boolean(n.awaitModifier)) ||
    (!ts.isFunctionLike(n) && Boolean(ts.forEachChild(n, waits)))
  // A value nobody uses may be left out of the bundle (PURE). A statement may not: it can change things.
  // apart: it is taken apart right away, as in const { a, b } = x. Then nothing at all would bring down the whole file.
  const guard = (n, pure, apart = false) => {
    const net = apart ? '__repollySome' : '__repollyTry'
    begin(
      start(n),
      waits(n) ? `await ${net}Later(async () => (` : `${pure ? '/* @__PURE__ */ ' : ''}${net}(() => (`,
    )
    end(n.end, '\n))')
  }
  const acts = (n) =>
    ts.isIfStatement(n) ||
    ts.isIterationStatement(n, false) ||
    ts.isThrowStatement(n) ||
    ts.isTryStatement(n) ||
    ts.isSwitchStatement(n)
  for (const n of statements) {
    if (n.modifiers?.some((m) => m.kind === K.DeclareKeyword)) continue
    if (ts.isVariableStatement(n)) {
      for (const d of n.declarationList.declarations)
        if (d.initializer && !harmless(d.initializer)) guard(d.initializer, true, !ts.isIdentifier(d.name))
    } else if (ts.isExpressionStatement(n) && !ts.isStringLiteral(n.expression)) {
      const x = n.expression
      guard(x, false)
      // module.exports = { … } that fails has to leave something behind that says so. Otherwise everybody who
      // needs it goes on with an empty one.
      if (ts.isBinaryExpression(x) && x.operatorToken.kind === K.EqualsToken && !harmless(x.right))
        guard(x.right, false)
    } else if (ts.isExportAssignment(n) && !n.isExportEquals && !harmless(n.expression))
      guard(n.expression, true)
    else if (acts(n)) {
      begin(start(n), waits(n) ? 'await __repollyTryLater(async () => {' : '__repollyTry(() => {')
      end(n.end, '\n});')
    }
  }
  // Classes do a lot while a file loads. Decorators want packages we do not have, so they go. A base class that
  // is missing gets a stand-in, and static values get the same net as other top-level ones.
  const tame = (n) => {
    for (const x of [n, ...n.members, ...n.members.flatMap((m) => m.parameters ?? [])])
      for (const d of x.modifiers ?? []) if (ts.isDecorator(d)) drop(start(d), d.end)
    const base = n.heritageClauses?.find((h) => h.token === K.ExtendsKeyword)?.types[0]
    if (base && !waits(base)) {
      begin(start(base.expression), '__repollyBase(() => (')
      end(base.expression.end, '))')
      drop(base.expression.end, base.end) // <Props>
    }
    for (const m of n.members)
      if (
        ts.isPropertyDeclaration(m) &&
        m.initializer &&
        m.modifiers?.some((x) => x.kind === K.StaticKeyword) &&
        !harmless(m.initializer)
      )
        guard(m.initializer, false)
  }

  // ---- 3 and 4.
  const spots = []
  const hit = (kind, home, from, to, name) => {
    spots.push(name ? [kind, home, from, to, name] : [kind, home, from, to])
    return `__repollyHit(${id}, ${spots.length - 1})`
  }
  // One statement, with or without braces around it. first: what to do before it.
  const enter = (n, first) => {
    if (ts.isBlock(n)) begin(start(n) + 1, ` ${first};`)
    else {
      begin(start(n), `{ ${first}; `)
      end(n.end, ' }')
    }
  }
  const expression = (n, first) => {
    begin(start(n), `(${first}, `)
    end(n.end, ')')
  }
  // It may throw, or leave in the middle. Then nothing after it runs.
  const leaves = (n) =>
    ts.isCallExpression(n) ||
    ts.isAwaitExpression(n) ||
    ts.isNewExpression(n) ||
    ts.isReturnStatement(n) ||
    ts.isThrowStatement(n) ||
    ts.isBreakOrContinueStatement(n) ||
    (!ts.isFunctionLike(n) && Boolean(ts.forEachChild(n, leaves)))
  // home: the spot of the function we are in, or -1.
  const walk = (n, home) => {
    if (ts.isTypeNode(n) || ts.isDecorator(n)) return
    if (ts.isClassLike(n)) tame(n)
    // import(…) gives a promise, and who waits for one cannot be asked.
    if (ts.isCallExpression(n) && n.expression.kind === K.ImportKeyword) {
      begin(start(n.expression), '__repollyImport')
      drop(start(n.expression), n.expression.end)
    }
    // Nobody can read a pattern in the code that is put together while it runs.
    if (
      (ts.isNewExpression(n) || ts.isCallExpression(n)) &&
      ts.isIdentifier(n.expression) &&
      n.expression.text === 'RegExp'
    ) {
      begin(start(n), '__repollyPattern(')
      end(n.end, ')')
    }
    if (ts.isFunctionLike(n) && n.body) {
      const here = spots.length
      const first = hit('function', home, start(n), n.end, nameOf(n))
      if (ts.isBlock(n.body)) begin(start(n.body) + 1, ` ${first};`)
      else expression(n.body, first)
      ts.forEachChild(n, (x) => walk(x, here))
      return
    }
    if (ts.isIterationStatement(n, false)) {
      const first = home < 0 ? '' : '; ' + hit('loop', home, start(n.statement), n.statement.end)
      enter(n.statement, '__repollyTick()' + first)
    }
    if (home >= 0) {
      const spot = (kind, x) => hit(kind, home, start(x), x.end)
      if (ts.isIfStatement(n)) {
        enter(n.thenStatement, spot('then', n.thenStatement))
        if (n.elseStatement && !ts.isIfStatement(n.elseStatement))
          enter(n.elseStatement, spot('else', n.elseStatement))
      } else if (ts.isConditionalExpression(n)) {
        expression(n.whenTrue, spot('then', n.whenTrue))
        expression(n.whenFalse, spot('else', n.whenFalse))
      } else if (ts.isBinaryExpression(n) && LAZY.has(n.operatorToken.kind))
        expression(n.right, spot(LAZY.get(n.operatorToken.kind), n.right))
      else if (ts.isCaseOrDefaultClause(n) && n.statements.length)
        begin(start(n.statements[0]), hit('case', home, start(n.statements[0]), n.end) + '; ')
      else if (ts.isCatchClause(n)) enter(n.block, spot('catch', n.block))
      if ((isCheck(n) && matters(n)) || decides(n)) {
        const k = spots.length
        hit('yes', home, start(n), n.end)
        hit('no', home, start(n), n.end)
        begin(start(n), `__repollySaw(${id}, ${k}, `)
        end(n.end, easy(n) ? `, ${easy(n)})` : ')')
      }
      if (looksUp(n)) {
        const k = spots.length
        hit('found', home, start(n), n.end)
        hit('looked', home, start(n), n.end)
        begin(start(n), `__repollyGot(${id}, ${k}, `)
        end(n.end, ')')
      }
      if (ts.isBlock(n) || ts.isCaseOrDefaultClause(n)) {
        let risky = false
        for (const x of n.statements) {
          if (risky && !ts.isFunctionDeclaration(x)) {
            begin(start(x), hit('after', home, start(x), n.statements.at(-1).end) + '; ')
            risky = false
          }
          risky ||= leaves(x)
        }
      }
    }
    ts.forEachChild(n, (x) => walk(x, home))
  }
  for (const n of statements) walk(n, -1)

  edits.sort((a, b) => a.pos - b.pos || (b.ends ?? 0) - (a.ends ?? 0) || a.order - b.order)
  let out = ''
  let from = 0
  for (const { pos, add, next = pos } of edits) {
    if (pos < from) continue // inside something that was taken out
    out += text.slice(from, pos) + add
    from = next
  }
  out += text.slice(from)
  if (stays) out += '\n;' + [...stays.imports, ...stays.exports].map((line) => line + ';\n').join('')
  return { text: out, spots }
}

// What never ran in the functions that did run, and checks that always gave the same answer: [kind, home, start, end],
// only the outermost.
//   spots: from prepare(). ran: the numbers of the spots that were reached.
export function gaps(spots, ran) {
  const reached = new Set(ran)
  const out = []
  const missed = [...spots.entries()]
    .filter(([k, [kind, home]]) => {
      if (reached.has(k) || !reached.has(home)) return false
      // A check that was never made is part of something else that never ran.
      if (kind === 'looked') return false
      return kind === 'yes' || kind === 'found'
        ? reached.has(k + 1)
        : kind === 'no'
          ? reached.has(k - 1)
          : true
    })
    .map(([, s]) => s)
    .sort((a, b) => a[2] - b[2] || b[3] - a[3])
  for (const s of missed) if (!out.length || s[2] >= out.at(-1)[3]) out.push(s)
  return out
}
