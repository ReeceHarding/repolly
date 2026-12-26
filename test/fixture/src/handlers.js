// No types at all. What a parameter looks like is worked out from what is done with it.
export const clientAddress = (c) => ({ address: c.req.header('x-real-ip'), kind: c.kind.toUpperCase() })
export function whoIsThere(context) {
  const { req, kind } = context
  return { address: req.header('x-real-ip'), kind: kind.toUpperCase() }
}
export const proxyAddress = (c) => ({ address: c.req.header('x-forwarded-for'), kind: c.kind.toUpperCase() })
