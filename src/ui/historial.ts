import { expensesIn, totalPenCents } from '../domain/expenses'
import type { Ctx } from './app'
import { money, periodStepper, shownPeriods } from './common'
import { h } from './dom'
import { dayList } from './list'

export function renderHistorial(el: HTMLElement, ctx: Ctx): void {
  const data = ctx.get()
  const periods = shownPeriods(data)
  const index = Math.min(ctx.view.period, periods.length - 1)
  const all = expensesIn(data, periods[index]!)
  const only = ctx.view.category
  const expenses = only ? all.filter((e) => e.categoryId === only) : all
  const used = data.categories.filter((c) => c.id === only || all.some((e) => e.categoryId === c.id))
  const chip = (id: string | null, name: string) => h('button', {
    testid: `solo-${id ?? 'todo'}`, class: 'filter', 'aria-pressed': String(only === id),
    click: () => { ctx.view.category = id; renderHistorial(el, ctx) } }, name)

  el.replaceChildren(...[
    h('h1', {}, 'Historial'),
    periodStepper(periods, index, (to) => { ctx.view.period = to; renderHistorial(el, ctx) }),
    h('p', { class: 'subtotal' }, h('span', {}, 'Total'),
      h('b', { testid: 'total' }, money(totalPenCents(expenses)))),
    used.length ? h('div', { class: 'filters' }, chip(null, 'Todo'), ...used.map((c) => chip(c.id, c.name))) : null,
    ...dayList(el, ctx, expenses),
    expenses.length ? null : h('p', { class: 'empty' }, 'No hay gastos en este periodo. Toca + para anotar uno.'),
  ].filter((n) => n !== null))
}
