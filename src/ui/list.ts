import { addDays } from '../domain/dates'
import { totalPenCents } from '../domain/expenses'
import { deleteEntry, saveEntry, type EntryInput, type EntryKind } from '../domain/ledger'
import { toPenCents } from '../domain/money'
import { inPeriod, type Period } from '../domain/periods'
import type { AppData, Currency, ISODate } from '../domain/types'
import type { Ctx } from './app'
import { categoryBadge, dayMonth, money, PATHS, roundBadge, SAVE_ERROR, screenBar, shortDate } from './common'
import { h } from './dom'
import { entryForm } from './form'

export interface Movement {
  kind: EntryKind
  id: string
  date: ISODate
  amountCents: number
  currency: Currency
  rate: number | null
  note: string
  /** Cuentas que toca; en una transferencia, origen y destino. */
  accounts: string[]
  categoryId: string | null
  salary: boolean
}

/** Todo lo anotado en un periodo, lo más reciente primero. */
export function movementsIn(data: AppData, p: Period): Movement[] {
  const all: Movement[] = [
    ...data.expenses.map((e) => ({ ...e, kind: 'gasto' as const, accounts: [e.accountId], salary: false })),
    ...data.incomes.map((i) => ({ ...i, kind: 'ingreso' as const, accounts: [i.accountId], categoryId: null })),
    ...data.transfers.map((t) => ({ ...t, kind: 'transferencia' as const, accounts: [t.fromId, t.toId],
      categoryId: null, currency: 'PEN' as const, rate: null, salary: false })),
  ]
  return all.filter((m) => inPeriod(m.date, p)).reverse().sort((a, b) => b.date.localeCompare(a.date))
}

export const sumOf = (list: Movement[], kind: EntryKind) =>
  list.filter((m) => m.kind === kind).reduce((sum, m) => sum + toPenCents(m.amountCents, m.currency, m.rate), 0)

export const accountName = (data: AppData, id: string) => data.accounts.find((a) => a.id === id)?.name ?? 'Sin cuenta'

const dayName = (day: ISODate, today: ISODate) =>
  day === today ? 'Hoy' : day === addDays(today, -1) ? 'Ayer' : shortDate(day)

/** Los movimientos agrupados por día, con lo gastado en cada uno. */
export function dayList(el: HTMLElement, ctx: Ctx, list: Movement[]): HTMLElement[] {
  return [...new Set(list.map((m) => m.date))].flatMap((day) => {
    const ofDay = list.filter((m) => m.date === day)
    const spent = totalPenCents(ctx.get().expenses.filter((e) => ofDay.some((m) => m.id === e.id)))
    return [
      h('h2', { testid: `dia-${day}`, class: 'day' },
        h('span', {}, dayName(day, ctx.today())), h('span', {}, spent ? money(spent) : '')),
      ...ofDay.map((m) => movementRow(el, ctx, m, false)),
    ]
  })
}

/** `el` es la pantalla que ocupará la edición. */
export function movementRow(el: HTMLElement, ctx: Ctx, m: Movement, dated: boolean): HTMLElement {
  const data = ctx.get()
  const category = data.categories.find((c) => c.id === m.categoryId)?.name ?? 'Sin categoría'
  const title = m.kind === 'gasto' ? category : m.kind === 'ingreso' ? (m.salary ? 'Sueldo' : 'Ingreso') : 'Transferencia'
  const account = accountName(data, m.accounts[0]!)
  const detail = m.kind === 'transferencia' ? `${account} → ${accountName(data, m.accounts[1]!)}` : m.note || account
  const sign = m.kind === 'gasto' ? '-' : m.kind === 'ingreso' ? '+' : ''
  // Con los montos ocultos, money devuelve puntos también para los de dólares.
  const amount = m.currency === 'PEN' || ctx.view.concealed ? money(m.amountCents)
    : `$ ${(m.amountCents / 100).toFixed(2)}`
  const day = dated ? (m.date === ctx.today() ? 'Hoy' : dayMonth(m.date)) : ''
  const under = [day, m.kind !== 'transferencia' && m.note ? account : ''].filter(Boolean).join(', ')
  const badge = m.kind === 'gasto' ? categoryBadge(data.categories, m.categoryId!)
    : m.kind === 'ingreso' ? roundBadge(PATHS.income, 150) : roundBadge(PATHS.transfer, 230)
  return h('button', { testid: `${m.kind}-${m.id}`, class: `row-item ${m.kind}`, click: () => renderEdit(el, ctx, m) },
    badge,
    h('span', {}, title, h('small', {}, detail)),
    h('span', { class: 'amount-col' }, h('b', {}, `${sign}${amount}`), h('small', {}, under)))
}

function renderEdit(el: HTMLElement, ctx: Ctx, m: Movement): void {
  const listPosition = window.scrollY
  const back = () => {
    ctx.refresh()
    window.scrollTo(0, listPosition)
  }
  ctx.view.editing = true
  const initial: EntryInput = { kind: m.kind, amount: (m.amountCents / 100).toFixed(2), currency: m.currency,
    categoryId: m.categoryId, accountId: m.accounts[0]!, toId: m.accounts[1] ?? null, date: m.date, note: m.note,
    salary: m.salary, rate: String(m.rate ?? ctx.get().usdRate ?? '') }
  const form = entryForm(ctx, initial, (input) => {
    const result = saveEntry(ctx.get(), input, ctx.today(), m.id)
    if (!result.ok) return result.error
    if (!ctx.set(result.data)) return SAVE_ERROR
    back()
    ctx.notify('Cambios guardados')
    return null
  }, { fixedKind: true })
  const error = h('p', { class: 'error', role: 'alert' })
  const remove = () => {
    if (!confirm(`¿Borrar ${m.kind === 'transferencia' ? 'esta transferencia' : `este ${m.kind}`}?`)) return
    if (!ctx.set(deleteEntry(ctx.get(), m.kind, m.id))) return void (error.textContent = SAVE_ERROR)
    back()
    ctx.notify('Borrado')
  }
  el.parentElement!.classList.add('entry')
  el.replaceChildren(
    screenBar(`Editar ${m.kind}`, back, h('button', { testid: 'borrar', class: 'danger', click: remove }, 'Borrar')),
    error,
    form)
  window.scrollTo(0, 0)
}
