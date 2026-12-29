import { deleteExpense, expensesIn, totalPenCents, updateExpense } from '../domain/expenses'
import { formatPen } from '../domain/money'
import { listPeriods, type Period } from '../domain/periods'
import { byCategory } from '../domain/summary'
import { METHODS, type Expense } from '../domain/types'
import type { Ctx } from './app'
import { errorBox, limitLine, SAVE_ERROR, shortDate } from './common'
import { h } from './dom'
import { expenseForm } from './form'

export function renderMes(el: HTMLElement, ctx: Ctx, index = 0): void {
  const data = ctx.get()
  // El periodo de "antes del primer sueldo" solo aparece si tiene gastos.
  const periods = listPeriods(data.paydays).filter((p) => p.start !== null || expensesIn(data, p).length > 0)
  const period = periods[index]!
  const expenses = expensesIn(data, period)
  const total = totalPenCents(expenses)
  const step = (testid: string, label: string, to: number) => h('button',
    { testid, disabled: to < 0 || to >= periods.length, click: () => renderMes(el, ctx, to) }, label)

  el.replaceChildren(...[
    h('div', { class: 'row' },
      step('periodo-anterior', '‹ Anterior', index + 1),
      h('span', { testid: 'periodo' }, periodName(period)),
      step('periodo-siguiente', 'Siguiente ›', index - 1)),
    h('header', {}, 'Total', h('strong', { testid: 'total' }, formatPen(total))),
    limitLine(total, data.limitCents),
    ...byCategory(expenses, data.categories).map((c) =>
      h('div', { class: 'row' }, h('span', {}, c.name), h('span', {}, formatPen(c.cents)))),
    h('h2', {}, 'Gastos'),
    ...(expenses.length ? expenses.map((e) => row(el, ctx, e)) : [h('p', {}, 'Todavía no hay gastos.')]),
  ].filter((n) => n !== null))
}

function periodName(p: Period): string {
  if (p.start === null) return 'Antes del primer sueldo'
  return `${shortDate(p.start)} – ${p.end ? shortDate(p.end) : 'hoy'}`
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
  const error = errorBox()
  const remove = () => {
    if (!confirm('¿Borrar este gasto?')) return
    if (!ctx.set(deleteExpense(ctx.get(), e.id))) return void (error.textContent = SAVE_ERROR)
    ctx.refresh()
  }
  el.replaceChildren(
    h('h2', {}, 'Editar gasto'),
    form,
    error,
    h('div', { class: 'row' },
      h('button', { click: () => ctx.refresh() }, 'Cancelar'),
      h('button', { testid: 'borrar', class: 'over', click: remove }, 'Borrar')))
}
