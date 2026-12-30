import { toPenCents } from '../domain/money'
import type { AppData, Currency } from '../domain/types'

/** Comilla delante de = + - @ para que Excel no lo ejecute como fórmula. */
function cell(value: string): string {
  const safe = /^[=+\-@\t\r]/.test(value) ? `'${value}` : value
  return /[",\r\n]/.test(safe) ? `"${safe.replace(/"/g, '""')}"` : safe
}

const money = (cents: number) => (cents / 100).toFixed(2)

export function toCsv(data: AppData): string {
  const account = (id: string) => data.accounts.find((a) => a.id === id)?.name ?? 'Sin cuenta'
  const row = (kind: string, date: string, cents: number, currency: Currency, rate: number | null,
    category: string, accounts: string, note: string) => ({ date, line: [date, kind, money(cents), currency,
    rate?.toString() ?? '', money(toPenCents(cents, currency, rate)), cell(category), cell(accounts), cell(note)].join(',') })
  const rows = [
    ...data.expenses.map((e) => row('gasto', e.date, e.amountCents, e.currency, e.rate,
      data.categories.find((c) => c.id === e.categoryId)?.name ?? 'Sin categoría', account(e.accountId), e.note)),
    ...data.incomes.map((i) => row('ingreso', i.date, i.amountCents, i.currency, i.rate,
      i.salary ? 'Sueldo' : '', account(i.accountId), i.note)),
    ...data.transfers.map((t) => row('transferencia', t.date, t.amountCents, 'PEN', null,
      '', `${account(t.fromId)} a ${account(t.toId)}`, t.note)),
  ].sort((a, b) => a.date.localeCompare(b.date))
  const header = 'fecha,tipo,monto,moneda,tipo_cambio,monto_soles,categoria,cuenta,nota'
  return `\uFEFF${[header, ...rows.map((r) => r.line)].join('\r\n')}\r\n`
}
