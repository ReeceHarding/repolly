// Works out the text that a piece of code builds, as far as it can be read off without running it:
// new RegExp(`\\.(${ENDINGS.join('|')})$`) is a pattern like any other, only assembled from parts.
import ts from 'typescript'

// A part that depends on something else, like a parameter. Whoever makes a text out of the pattern puts a word there.
export const UNKNOWN = '\ue000'
const isMethod = (x, names) =>
  ts.isCallExpression(x) && ts.isPropertyAccessExpression(x.expression) && names.test(x.expression.name.text)
const bare = (x) => {
  while (
    ts.isParenthesizedExpression(x) ||
    ts.isAsExpression(x) ||
    ts.isSatisfiesExpression(x) ||
    ts.isNonNullExpression(x)
  )
    x = x.expression
  return x
}
const nameOf = (p) => (p.name && !ts.isComputedPropertyName(p.name) ? p.name.text : null)

export function speller(mods) {
  // The value a name stands for: [the file it is in, the code].
  const meaning = (m, x) => {
    if (!ts.isIdentifier(x)) return null
    // Declared next to it, inside the function?
    for (let p = x.parent; p; p = p.parent)
      if (ts.isBlock(p))
        for (const s of p.statements)
          if (ts.isVariableStatement(s))
            for (const d of s.declarationList.declarations)
              if (ts.isIdentifier(d.name) && d.name.text === x.text)
                return d.initializer ? [m, bare(d.initializer)] : null
    const found = mods.find(m, x.text)
    const node = found?.nodes[0]
    return node && ts.isVariableDeclaration(node) && node.initializer
      ? [found.m, bare(node.initializer)]
      : null
  }
  const list = (m, x, depth) => {
    x = bare(x)
    if (depth > 10) return null
    if (ts.isArrayLiteralExpression(x))
      return x.elements.flatMap((e) =>
        ts.isSpreadElement(e) ? (list(m, e.expression, depth + 1) ?? []) : [text(m, e, depth + 1)],
      )
    if (ts.isNewExpression(x) && x.arguments?.length) return list(m, x.arguments[0], depth + 1) // new Set([...])
    if (isMethod(x, /^(keys|values|from)$/) && x.arguments.length === 1) {
      const [where, of] = meaning(m, bare(x.arguments[0])) ?? [m, bare(x.arguments[0])]
      if (!ts.isObjectLiteralExpression(of)) return list(where, of, depth + 1)
      return of.properties
        .map((p) =>
          x.expression.name.text === 'keys'
            ? nameOf(p)
            : ts.isPropertyAssignment(p)
              ? text(where, p.initializer, depth + 1)
              : null,
        )
        .filter((s) => s !== null)
    }
    if (isMethod(x, /^(map|filter|sort|toSorted|reverse|toReversed|slice|flat|concat|keys|values)$/))
      return list(m, x.expression.expression, depth + 1)
    const known = meaning(m, x)
    return known && list(...known, depth + 1)
  }
  const text = (m, x, depth = 0) => {
    x = bare(x)
    if (depth > 10) return UNKNOWN
    if (ts.isStringLiteralLike(x)) return x.text
    if (ts.isNumericLiteral(x)) return x.text
    if (ts.isRegularExpressionLiteral(x)) return x.text.slice(1, x.text.lastIndexOf('/'))
    if (ts.isTemplateExpression(x))
      return (
        x.head.text + x.templateSpans.map((s) => text(m, s.expression, depth + 1) + s.literal.text).join('')
      )
    if (ts.isTaggedTemplateExpression(x)) {
      // String.raw
      const t = x.template
      if (ts.isNoSubstitutionTemplateLiteral(t)) return t.rawText ?? t.text
      return (
        (t.head.rawText ?? t.head.text) +
        t.templateSpans
          .map((s) => text(m, s.expression, depth + 1) + (s.literal.rawText ?? s.literal.text))
          .join('')
      )
    }
    if (ts.isBinaryExpression(x) && x.operatorToken.kind === ts.SyntaxKind.PlusToken)
      return text(m, x.left, depth + 1) + text(m, x.right, depth + 1)
    if (ts.isConditionalExpression(x))
      return `(?:${text(m, x.whenTrue, depth + 1)}|${text(m, x.whenFalse, depth + 1)})`
    if (isMethod(x, /^join$/)) {
      const parts = list(m, x.expression.expression, depth + 1)
      if (parts) return parts.join(x.arguments[0] ? text(m, x.arguments[0], depth + 1) : ',')
    }
    if (ts.isNewExpression(x) && x.arguments?.length) return text(m, x.arguments[0], depth + 1)
    if (isMethod(x, /^(fromCharCode|fromCodePoint)$/)) {
      const codes = x.arguments.map((a) => (ts.isNumericLiteral(a) ? Number(a.text) : NaN))
      return codes.every((n) => n >= 0 && n <= 0x10ffff) ? String.fromCodePoint(...codes) : UNKNOWN
    }
    if (isMethod(x, /^(replace|replaceAll|trim|toLowerCase|toUpperCase|toString)$/))
      return text(m, x.expression.expression, depth + 1)
    if (ts.isPropertyAccessExpression(x)) {
      if (x.name.text === 'source') return text(m, x.expression, depth + 1)
      const known = meaning(m, bare(x.expression))
      const p =
        known &&
        ts.isObjectLiteralExpression(known[1]) &&
        known[1].properties.find((p) => ts.isPropertyAssignment(p) && nameOf(p) === x.name.text)
      return p ? text(known[0], p.initializer, depth + 1) : UNKNOWN
    }
    const known = meaning(m, x)
    return known ? text(...known, depth + 1) : UNKNOWN
  }
  // new RegExp(...) as "/…/flags". Null if nothing about it can be read off.
  return (m, call) => {
    if (!call.arguments?.length) return null
    const src = text(m, call.arguments[0])
    if (!src.replaceAll(UNKNOWN, '')) return null
    const flags = call.arguments[1] && ts.isStringLiteralLike(call.arguments[1]) ? call.arguments[1].text : ''
    return `/${src}/${flags}`
  }
}
