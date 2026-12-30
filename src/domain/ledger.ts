import type { ISODate } from './dates'
import { addExpense, deleteExpense, updateExpense, type Result } from './expenses'
import { parseAmount, parseRate, toPenCents } from './money'
import { addPayday } from './periods'
import type { AccountKind, AppData, Bill, Currency, Income, Transfer } from './types'

export type EntryKind = 'gasto' | 'ingreso' | 'transferencia'

/** Lo que se escribe en la pantalla de anotar. */
export interface EntryInput {
  kind: EntryKind
  amount: string
  currency: Currency
  categoryId: string | null
  accountId: string | null
  /** Cuenta destino de una transferencia. */
  toId: string | null
  date: ISODate
  note: string
  /** Un ingreso que es el sueldo abre un periodo nuevo. */
  salary: boolean
  rate?: string
}

const fail = (error: string) => ({ ok: false as const, error })
const hasAccount = (data: AppData, id: string | null) => data.accounts.some((a) => a.id === id)

export function balanceCents(data: AppData, accountId: string): number {
  let cents = data.accounts.find((a) => a.id === accountId)?.openingCents ?? 0
  for (const e of data.expenses) if (e.accountId === accountId) cents -= toPenCents(e.amountCents, e.currency, e.rate)
  for (const i of data.incomes) if (i.accountId === accountId) cents += toPenCents(i.amountCents, i.currency, i.rate)
  for (const t of data.transfers) {
    if (t.fromId === accountId) cents -= t.amountCents
    if (t.toId === accountId) cents += t.amountCents
  }
  return cents
}

/** Lo que se tiene menos lo que se debe. */
export const totalBalance = (data: AppData) =>
  data.accounts.reduce((sum, a) => sum + balanceCents(data, a.id), 0)

/** Ajusta el saldo inicial para que la cuenta quede hoy en `target`. */
export function setBalance(data: AppData, accountId: string, target: number): Result {
  const account = data.accounts.find((a) => a.id === accountId)
  if (!account) return fail('Esa cuenta ya no existe')
  const openingCents = target - (balanceCents(data, accountId) - (account.openingCents ?? 0))
  return { ok: true, data: { ...data,
    accounts: data.accounts.map((a) => (a.id === accountId ? { ...a, openingCents } : a)) } }
}

export function addAccount(data: AppData, name: string, kind: AccountKind): Result {
  const clean = name.trim()
  if (!clean) return fail('Escribe un nombre')
  if (data.accounts.some((a) => a.name.toLowerCase() === clean.toLowerCase()))
    return fail('Ya existe una cuenta con ese nombre')
  const account = { id: crypto.randomUUID(), name: clean, kind, openingCents: null }
  return { ok: true, data: { ...data, accounts: [...data.accounts, account] } }
}

export function saveEntry(data: AppData, input: EntryInput, today: ISODate, id?: string): Result {
  if (input.kind === 'gasto') {
    if (!hasAccount(data, input.accountId)) return fail('Elige una cuenta')
    const { amount, currency, categoryId, date, note, rate } = input
    const expense = { amount, currency, categoryId, accountId: input.accountId!, date, note,
      ...(rate !== undefined && { rate }) }
    return id ? updateExpense(data, id, expense, today) : addExpense(data, expense, today)
  }

  const amountCents = parseAmount(input.amount)
  if (amountCents === null) return fail('Escribe un monto válido')
  if (!hasAccount(data, input.accountId)) return fail('Elige una cuenta')
  if (input.kind === 'transferencia') {
    if (!hasAccount(data, input.toId)) return fail('Elige la cuenta de destino')
    if (input.toId === input.accountId) return fail('Elige dos cuentas distintas')
  }
  if (!input.date) return fail('Elige una fecha')
  if (input.date > today) return fail('La fecha no puede ser futura')

  const list: (Income | Transfer)[] = input.kind === 'ingreso' ? data.incomes : data.transfers
  const previous = id ? list.find((m) => m.id === id) : undefined
  if (id && !previous) return fail('Ese movimiento ya no existe')
  const common = { id: previous?.id ?? crypto.randomUUID(), createdAt: previous?.createdAt ?? today,
    amountCents, date: input.date, note: input.note.trim() }
  const put = <T extends { id: string }>(items: T[], item: T) =>
    previous ? items.map((m) => (m.id === item.id ? item : m)) : [...items, item]

  if (input.kind === 'transferencia') {
    const transfer: Transfer = { ...common, fromId: input.accountId!, toId: input.toId! }
    return { ok: true, data: { ...data, transfers: put(data.transfers, transfer) } }
  }
  let rate: number | null = null
  if (input.currency === 'USD') {
    const kept = previous && 'currency' in previous && previous.currency === 'USD' ? previous.rate : data.usdRate
    rate = input.rate !== undefined ? parseRate(input.rate) : kept
    if (!rate) return fail(input.rate === undefined ? 'Pon el tipo de cambio en Ajustes'
      : 'Escribe un tipo de cambio válido')
  }
  const income: Income = { ...common, currency: input.currency, rate, accountId: input.accountId!,
    salary: input.salary }
  const paydays = income.salary ? addPayday(data.paydays, income.date, today) : data.paydays
  return { ok: true, data: { ...data, paydays, incomes: put(data.incomes, income) } }
}

export function deleteEntry(data: AppData, kind: EntryKind, id: string): AppData {
  if (kind === 'gasto') return deleteExpense(data, id)
  if (kind === 'ingreso') return { ...data, incomes: data.incomes.filter((i) => i.id !== id) }
  return { ...data, transfers: data.transfers.filter((t) => t.id !== id) }
}

export interface BillInput {
  name: string
  amount: string
  day: string
  categoryId: string
  accountId: string
}

export function addBill(data: AppData, input: BillInput): Result {
  const name = input.name.trim()
  if (!name) return fail('Escribe un nombre')
  const amountCents = parseAmount(input.amount)
  if (amountCents === null) return fail('Escribe un monto válido')
  const day = Number(input.day)
  if (!/^\d{1,2}$/.test(input.day.trim()) || day < 1 || day > 31) return fail('El día va de 1 a 31')
  if (!data.categories.some((c) => c.id === input.categoryId)) return fail('Elige una categoría')
  if (!hasAccount(data, input.accountId)) return fail('Elige una cuenta')
  const bill: Bill = { id: crypto.randomUUID(), name, amountCents, day, categoryId: input.categoryId,
    accountId: input.accountId, lastPaid: null }
  return { ok: true, data: { ...data, bills: [...data.bills, bill] } }
}

/** El día en que vence este mes; en meses cortos, el último día. */
export function dueDay(bill: Bill, today: ISODate): number {
  const [year, month] = today.split('-').map(Number) as [number, number]
  return Math.min(bill.day, new Date(Date.UTC(year, month, 0)).getUTCDate())
}

export const isPaid = (bill: Bill, today: ISODate) => bill.lastPaid === today.slice(0, 7)

export const dueBills = (data: AppData, today: ISODate) =>
  data.bills.filter((b) => !isPaid(b, today) && Number(today.slice(8)) >= dueDay(b, today))

export function skipBill(data: AppData, id: string, today: ISODate): AppData {
  return { ...data, bills: data.bills.map((b) => (b.id === id ? { ...b, lastPaid: today.slice(0, 7) } : b)) }
}

export function payBill(data: AppData, id: string, today: ISODate): Result {
  const bill = data.bills.find((b) => b.id === id)
  if (!bill) return fail('Ese pago ya no existe')
  if (isPaid(bill, today)) return fail('Este mes ya está pagado')
  const result = addExpense(data, { amount: (bill.amountCents / 100).toFixed(2), currency: 'PEN',
    categoryId: bill.categoryId, accountId: bill.accountId, date: today, note: bill.name }, today)
  // Pagar un recibo no cambia la cuenta que se propone al anotar.
  return result.ok ? { ok: true, data: skipBill({ ...result.data, lastAccountId: data.lastAccountId }, id, today) }
    : result
}

export const deleteBill = (data: AppData, id: string): AppData =>
  ({ ...data, bills: data.bills.filter((b) => b.id !== id) })
