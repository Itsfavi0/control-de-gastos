import { totalPenCents } from './expenses'
import type { Category, Expense } from './types'

export function byCategory(expenses: Expense[], categories: Category[]):
  { id: string; name: string; cents: number }[] {
  const ids = [...new Set(expenses.map((e) => e.categoryId))]
  return ids
    .map((id) => ({ id, name: categories.find((c) => c.id === id)?.name ?? 'Sin categoría',
      cents: totalPenCents(expenses.filter((e) => e.categoryId === id)) }))
    .filter((row) => row.cents > 0)
    .sort((a, b) => b.cents - a.cents)
}

export function limitStatus(totalCents: number, limitCents: number | null):
  null | { remainingCents: number; level: 'ok' | 'warn' | 'over' } {
  if (limitCents === null) return null
  const level = totalCents >= limitCents ? 'over' : totalCents * 100 >= limitCents * 80 ? 'warn' : 'ok'
  return { remainingCents: limitCents - totalCents, level }
}
