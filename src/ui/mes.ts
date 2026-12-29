import { deleteExpense, expensesIn, totalPenCents, updateExpense } from '../domain/expenses'
import { formatPen } from '../domain/money'
import { periodFor } from '../domain/periods'
import { METHODS, type Expense } from '../domain/types'
import type { Ctx } from './app'
import { SAVE_ERROR } from './common'
import { h } from './dom'
import { expenseForm } from './form'

export const shortDate = (d: string) => `${d.slice(8, 10)}/${d.slice(5, 7)}/${d.slice(0, 4)}`

export function renderMes(el: HTMLElement, ctx: Ctx): void {
  const data = ctx.get()
  const expenses = expensesIn(data, periodFor(ctx.today(), data.paydays))
  el.replaceChildren(
    h('header', {}, 'Total', h('strong', { testid: 'total' }, formatPen(totalPenCents(expenses)))),
    ...(expenses.length ? expenses.map((e) => row(el, ctx, e)) : [h('p', {}, 'Todavía no hay gastos.')]))
}

function row(el: HTMLElement, ctx: Ctx, e: Expense): HTMLElement {
  const data = ctx.get()
  const category = data.categories.find((c) => c.id === e.categoryId)?.name ?? 'Sin categoría'
  const method = METHODS.find((m) => m.id === e.method)!.name
  const amount = e.currency === 'PEN' ? formatPen(e.amountCents) : `$ ${(e.amountCents / 100).toFixed(2)}`
  return h('button', { testid: `gasto-${e.id}`, class: 'expense', click: () => renderEdit(el, ctx, e) },
    h('span', {}, category,
      h('small', {}, [shortDate(e.date), method, e.note].filter(Boolean).join(' · '))),
    h('span', {}, amount))
}

function renderEdit(el: HTMLElement, ctx: Ctx, e: Expense): void {
  const form = expenseForm(ctx,
    { amount: (e.amountCents / 100).toFixed(2), currency: e.currency, categoryId: e.categoryId,
      method: e.method, date: e.date, note: e.note },
    (input) => {
      const result = updateExpense(ctx.get(), e.id, input, ctx.today())
      if (!result.ok) return result.error
      if (!ctx.set(result.data)) return SAVE_ERROR
      ctx.refresh()
      return null
    })
  const remove = () => {
    if (confirm('¿Borrar este gasto?') && ctx.set(deleteExpense(ctx.get(), e.id))) ctx.refresh()
  }
  el.replaceChildren(
    h('h2', {}, 'Editar gasto'),
    form,
    h('div', { class: 'row' },
      h('button', { click: () => ctx.refresh() }, 'Cancelar'),
      h('button', { testid: 'borrar', class: 'over', click: remove }, 'Borrar')))
}
