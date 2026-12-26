import { z } from 'zod'

export const schema = z.object({ a: z.string() })

export function formatVnd(amount: number): string {
  return new Intl.NumberFormat('vi-VN', { style: 'currency', currency: 'VND' }).format(amount)
}
