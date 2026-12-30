import { addDays } from '../domain/dates'
import { deleteExpense, totalPenCents, updateExpense } from '../domain/expenses'
import { METHODS, type Expense, type ISODate } from '../domain/types'
import type { Ctx } from './app'
import { categoryBadge, money, SAVE_ERROR, screenBar, shortDate } from './common'
import { h } from './dom'
import { expenseForm } from './form'

/**
 * Los gastos agrupados por día, con el subtotal de cada uno. Con `limit`, deja de añadir
 * días al llegar a esa cantidad de gastos. `el` es la pantalla que ocupará la edición.
 */
export function dayList(el: HTMLElement, ctx: Ctx, expenses: Expense[], limit = Infinity): HTMLElement[] {
  const days = [...new Set(expenses.map((e) => e.date))].sort().reverse()
  const nodes: HTMLElement[] = []
  let shown = 0
  for (const day of days) {
    if (shown >= limit) break
    const ofDay = expenses.filter((e) => e.date === day)
    shown += ofDay.length
    nodes.push(
      h('h2', { testid: `dia-${day}`, class: 'day' },
        h('span', {}, dayName(day, ctx.today())), h('span', {}, money(totalPenCents(ofDay)))),
      ...ofDay.map((e) => row(el, ctx, e)))
  }
  return nodes
}

function dayName(day: ISODate, today: ISODate): string {
  if (day === today) return 'Hoy'
  return day === addDays(today, -1) ? 'Ayer' : shortDate(day)
}

function row(el: HTMLElement, ctx: Ctx, e: Expense): HTMLElement {
  const data = ctx.get()
  const category = data.categories.find((c) => c.id === e.categoryId)?.name ?? 'Sin categoría'
  const method = METHODS.find((m) => m.id === e.method)!.name
  // Con los montos ocultos, money devuelve puntos también para los de dólares.
  const amount = e.currency === 'PEN' || ctx.view.concealed ? money(e.amountCents)
    : `$ ${(e.amountCents / 100).toFixed(2)}`
  return h('button', { testid: `gasto-${e.id}`, class: 'expense', click: () => renderEdit(el, ctx, e) },
    categoryBadge(data.categories, e.categoryId),
    h('span', {}, category, h('small', {}, e.note || method)),
    h('span', { class: 'amount-col' }, h('b', {}, amount), h('small', {}, e.note ? method : '')))
}

function renderEdit(el: HTMLElement, ctx: Ctx, e: Expense): void {
  const listPosition = window.scrollY
  const back = () => {
    ctx.refresh()
    window.scrollTo(0, listPosition)
  }
  ctx.view.editing = true
  const form = expenseForm(ctx,
    { amount: (e.amountCents / 100).toFixed(2), currency: e.currency, categoryId: e.categoryId,
      method: e.method, date: e.date, note: e.note, rate: String(e.rate ?? ctx.get().usdRate ?? '') },
    (input) => {
      const result = updateExpense(ctx.get(), e.id, input, ctx.today())
      if (!result.ok) return result.error
      if (!ctx.set(result.data)) return SAVE_ERROR
      back()
      ctx.notify('Cambios guardados')
      return null
    })
  const error = h('p', { class: 'error', role: 'alert' })
  const remove = () => {
    if (!confirm('¿Borrar este gasto?')) return
    if (!ctx.set(deleteExpense(ctx.get(), e.id))) return void (error.textContent = SAVE_ERROR)
    back()
    ctx.notify('Gasto borrado')
  }
  el.parentElement!.classList.add('entry')
  el.replaceChildren(
    screenBar('Editar gasto', back, h('button', { testid: 'borrar', class: 'danger', click: remove }, 'Borrar')),
    error,
    form)
  window.scrollTo(0, 0)
}
