// The older way to share code between files: require() and module.exports.
import ts from 'typescript'

const isExports = (x) =>
  (ts.isIdentifier(x) && x.text === 'exports') ||
  (ts.isPropertyAccessExpression(x) &&
    ts.isIdentifier(x.expression) &&
    x.expression.text === 'module' &&
    x.name.text === 'exports')
export const isCommonJs = (src) =>
  !ts.isExternalModule(src) && /\bmodule\.exports\b|\bexports\.\w|\brequire\(/.test(src.text)
// `exports.slug = …` and `module.exports = …`: what is shared under which name. The latter has none.
export function shares(n) {
  const x = ts.isExpressionStatement(n) && n.expression
  if (!x || !ts.isBinaryExpression(x) || x.operatorToken.kind !== ts.SyntaxKind.EqualsToken) return null
  if (isExports(x.left)) return { name: null, value: x.right }
  return ts.isPropertyAccessExpression(x.left) && isExports(x.left.expression)
    ? { name: x.left.name.text, value: x.right }
    : null
}
// require('./x') gives './x', and anything else null.
export const requires = (x) =>
  x &&
  ts.isCallExpression(x) &&
  ts.isIdentifier(x.expression) &&
  x.expression.text === 'require' &&
  x.arguments[0] &&
  ts.isStringLiteralLike(x.arguments[0])
    ? x.arguments[0].text
    : null
