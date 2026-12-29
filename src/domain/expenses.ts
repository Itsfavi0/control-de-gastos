import { parseAmount, parseRate, toPenCents } from './money'
import { inPeriod, type Period } from './periods'
import type { AppData, Currency, Expense, ISODate, PaymentMethod } from './types'

export interface ExpenseInput {
  amount: string
  currency: Currency
  categoryId: string | null
  method: PaymentMethod
  date: ISODate
  note: string
  /** Solo al editar un gasto en dólares. */
  rate?: string
}

export type Result = { ok: true; data: AppData } | { ok: false; error: string }

type Fields = Omit<Expense, 'id' | 'createdAt'>

function validate(data: AppData, input: ExpenseInput, today: ISODate, previous?: Expense):
  { ok: true; fields: Fields } | { ok: false; error: string } {
  const fail = (error: string) => ({ ok: false as const, error })
  const amountCents = parseAmount(input.amount)
  if (amountCents === null) return fail('Escribe un monto válido')
  if (!data.categories.some((c) => c.id === input.categoryId)) return fail('Elige una categoría')
  let rate: number | null = null
  if (input.currency === 'USD') {
    rate = input.rate !== undefined ? parseRate(input.rate)
      : previous?.currency === 'USD' ? previous.rate : data.usdRate
    if (!rate) return fail(input.rate === undefined ? 'Pon el tipo de cambio en Ajustes'
      : 'Escribe un tipo de cambio válido')
  }
  if (!input.date) return fail('Elige una fecha')
  if (input.date > today) return fail('La fecha no puede ser futura')
  const { currency, method, date } = input
  const categoryId = input.categoryId!
  return { ok: true, fields: { amountCents, currency, rate, categoryId, method, date, note: input.note.trim() } }
}

export function addExpense(data: AppData, input: ExpenseInput, today: ISODate): Result {
  const v = validate(data, input, today)
  if (!v.ok) return v
  const expense: Expense = { id: crypto.randomUUID(), createdAt: today, ...v.fields }
  return { ok: true, data: { ...data, lastMethod: input.method, expenses: [...data.expenses, expense] } }
}

export function updateExpense(data: AppData, id: string, input: ExpenseInput, today: ISODate): Result {
  const previous = data.expenses.find((e) => e.id === id)
  if (!previous) return { ok: false, error: 'Ese gasto ya no existe' }
  const v = validate(data, input, today, previous)
  if (!v.ok) return v
  const expenses = data.expenses.map((e) => (e.id === id ? { ...e, ...v.fields } : e))
  return { ok: true, data: { ...data, expenses } }
}

export function deleteExpense(data: AppData, id: string): AppData {
  return { ...data, expenses: data.expenses.filter((e) => e.id !== id) }
}

export function totalPenCents(expenses: Expense[]): number {
  return expenses.reduce((sum, e) => sum + toPenCents(e.amountCents, e.currency, e.rate), 0)
}

export function expensesIn(data: AppData, p: Period): Expense[] {
  return data.expenses
    .filter((e) => inPeriod(e.date, p))
    .reverse()
    .sort((a, b) => b.date.localeCompare(a.date))
}
