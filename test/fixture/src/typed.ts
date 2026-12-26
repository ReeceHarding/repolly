// Functions that take objects with types of their own. Only what a function reads has to match.
import { z } from 'zod'

interface User {
  id: string
  firstName: string
  lastName: string
  address?: { city: string; street: string }
}
type Member = { firstName: string; lastName: string; joinedAt: Date; role: 'admin' | 'guest' }

export const fullName = (user: User) => `${user.firstName} ${user.lastName}`.trim()
export function memberName({ firstName, lastName }: Member): string {
  return [firstName, lastName].join(' ').trim()
}
export const lastFirst = (user: User) => `${user.lastName} ${user.firstName}`.trim()

export const cityOf = (user: User) => user.address?.city.toUpperCase() ?? 'NOWHERE'
export function town(user: User): string {
  if (!user.address) return 'NOWHERE'
  return user.address.city.toUpperCase()
}

// "line" is only possible because the types are read all the way down.
type Base = Readonly<{ id: string; locked: boolean }>
type Linear = Base & Readonly<{ type: 'line' | 'arrow'; points: number[] }>
type Line = Linear & Readonly<{ type: 'line' }>
type Arrow = Linear & Readonly<{ type: 'arrow' }>
type Shape = (Base & { type: 'box' }) | (Base & { type: 'text'; text: string }) | Line | Arrow
export const isLinear = (shape: Shape | null) => shape !== null && (shape.type === 'line' || shape.type === 'arrow')
export const isArrow = (shape: Shape | null) => shape !== null && shape.type === 'arrow'
export const hasPoints = (shape: Shape | null) => ['arrow', 'line'].includes(shape?.type ?? '')

const Order = z.object({ total: z.number(), items: z.array(z.object({ price: z.number(), qty: z.number() })) })
export const sumItems = (order: z.infer<typeof Order>) => order.items.reduce((sum, i) => sum + i.price * i.qty, 0)
export function orderTotal(order: { items: { price: number; qty: number }[] }) {
  let total = 0
  for (const { price, qty } of order.items) total += price * qty
  return total
}

// The type of the parameter is written somewhere else.
type Describe = (item: { label: string; price: number }) => string
export const priceLine: Describe = (item) => `${item.label.trim()}: ${item.price.toFixed(2)}`
export const priceRow = ({ label, price }: { label: string; price: number }) => [label.trim(), price.toFixed(2)].join(': ')
