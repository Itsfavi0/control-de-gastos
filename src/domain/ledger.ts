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

/**
 * Lo que se tiene menos lo que se debe, sumando solo las cuentas cuyo saldo se ha escrito:
 * sin él, los gastos antiguos darían un negativo que no existe. null si no hay ninguna.
 */
export function totalBalance(data: AppData): number | null {
  const known = data.accounts.filter((a) => a.openingCents !== null)
  return known.length ? known.reduce((sum, a) => sum + balanceCents(data, a.id), 0) : null
}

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
  const incomes = put(data.incomes, income)
  let paydays = income.salary ? addPayday(data.paydays, income.date, today) : data.paydays
  const before = data.incomes.find((i) => i.id === income.id)
  if (before) paydays = dropPayday(paydays, before, incomes)
  return { ok: true, data: { ...data, paydays, incomes } }
}

/** Quita la fecha de un sueldo corregido o borrado, si ningún otro sueldo cae ese día. */
function dropPayday(paydays: ISODate[], old: Income, incomes: Income[]): ISODate[] {
  if (!old.salary || incomes.some((i) => i.salary && i.date === old.date)) return paydays
  const rest = paydays.filter((d) => d !== old.date)
  // La app necesita al menos una fecha de sueldo.
  return rest.length ? rest : paydays
}

export function deleteEntry(data: AppData, kind: EntryKind, id: string): AppData {
  if (kind === 'transferencia') return { ...data, transfers: data.transfers.filter((t) => t.id !== id) }
  if (kind === 'ingreso') {
    const old = data.incomes.find((i) => i.id === id)
    const incomes = data.incomes.filter((i) => i.id !== id)
    return { ...data, incomes, paydays: old ? dropPayday(data.paydays, old, incomes) : data.paydays }
  }
  // Borrar el gasto de un pago fijo lo deja otra vez pendiente.
  const paid = data.expenses.find((e) => e.id === id)?.bill
  const bills = data.bills.map((b) =>
    (b.id === paid?.id && b.lastPaid === paid.month ? { ...b, lastPaid: monthBefore(paid.month) } : b))
  return { ...deleteExpense(data, id), bills }
}

export interface BillInput {
  name: string
  amount: string
  day: string
  categoryId: string
  accountId: string
}

export function addBill(data: AppData, input: BillInput, today: ISODate): Result {
  const name = input.name.trim()
  if (!name) return fail('Escribe un nombre')
  const amountCents = parseAmount(input.amount)
  if (amountCents === null) return fail('Escribe un monto válido')
  const day = Number(input.day)
  if (!/^\d{1,2}$/.test(input.day.trim()) || day < 1 || day > 31) return fail('El día va de 1 a 31')
  if (!data.categories.some((c) => c.id === input.categoryId)) return fail('Elige una categoría')
  if (!hasAccount(data, input.accountId)) return fail('Elige una cuenta')
  const bill: Bill = { id: crypto.randomUUID(), name, amountCents, day, categoryId: input.categoryId,
    accountId: input.accountId, since: today.slice(0, 7), lastPaid: null }
  return { ok: true, data: { ...data, bills: [...data.bills, bill] } }
}

const shiftMonth = (month: string, by: number) => {
  const [y, m] = month.split('-').map(Number) as [number, number]
  return new Date(Date.UTC(y, m - 1 + by, 1)).toISOString().slice(0, 7)
}
const monthBefore = (month: string) => shiftMonth(month, -1)

/** El mes más antiguo que sigue sin pagarse. */
export const pendingMonth = (bill: Bill) => (bill.lastPaid ? shiftMonth(bill.lastPaid, 1) : bill.since)

/** El día en que vence en ese mes; en meses cortos, el último día. */
export function dueDay(bill: Bill, month: string): number {
  const [y, m] = month.split('-').map(Number) as [number, number]
  return Math.min(bill.day, new Date(Date.UTC(y, m, 0)).getUTCDate())
}

/** No queda nada por pagar hasta este mes. */
export const isPaid = (bill: Bill, today: ISODate) => pendingMonth(bill) > today.slice(0, 7)

export const isDue = (bill: Bill, today: ISODate) => {
  const month = pendingMonth(bill)
  const now = today.slice(0, 7)
  return month < now || (month === now && Number(today.slice(8)) >= dueDay(bill, month))
}

export const dueBills = (data: AppData, today: ISODate) => data.bills.filter((b) => isDue(b, today))

/** Da por saldado el mes pendiente más antiguo. */
export function skipBill(data: AppData, id: string): AppData {
  return { ...data, bills: data.bills.map((b) => (b.id === id ? { ...b, lastPaid: pendingMonth(b) } : b)) }
}

export function payBill(data: AppData, id: string, today: ISODate): Result {
  const bill = data.bills.find((b) => b.id === id)
  if (!bill) return fail('Ese pago ya no existe')
  if (isPaid(bill, today)) return fail('Este mes ya está pagado')
  const result = addExpense(data, { amount: (bill.amountCents / 100).toFixed(2), currency: 'PEN',
    categoryId: bill.categoryId, accountId: bill.accountId, date: today, note: bill.name }, today)
  if (!result.ok) return result
  const paid = { id, month: pendingMonth(bill) }
  const expenses = result.data.expenses.map((e, i) =>
    (i === result.data.expenses.length - 1 ? { ...e, bill: paid } : e))
  // Pagar un recibo no cambia la cuenta que se propone al anotar.
  return { ok: true, data: skipBill({ ...result.data, expenses, lastAccountId: data.lastAccountId }, id) }
}

export const deleteBill = (data: AppData, id: string): AppData =>
  ({ ...data, bills: data.bills.filter((b) => b.id !== id) })
