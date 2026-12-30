import type { Ctx } from './app'
import { money, periodStepper, shownPeriods } from './common'
import { h } from './dom'
import { dayList, movementsIn, sumOf } from './list'

export function renderHistorial(el: HTMLElement, ctx: Ctx): void {
  const data = ctx.get()
  const periods = shownPeriods(data)
  const index = Math.min(ctx.view.period, periods.length - 1)
  const all = movementsIn(data, periods[index]!)
  const only = ctx.view.category
  const list = only ? all.filter((m) => m.categoryId === only) : all
  const used = data.categories.filter((c) => c.id === only || all.some((m) => m.categoryId === c.id))
  const chip = (id: string | null, name: string) => h('button', {
    testid: `solo-${id ?? 'todo'}`, class: 'filter', 'aria-pressed': String(only === id),
    click: () => { ctx.view.category = id; renderHistorial(el, ctx) } }, name)

  el.replaceChildren(...[
    h('h1', {}, 'Historial'),
    periodStepper(periods, index, (to) => { ctx.view.period = to; renderHistorial(el, ctx) }),
    h('p', { class: 'subtotal' }, h('span', {}, 'Gastado'), h('b', { testid: 'total' }, money(sumOf(list, 'gasto')))),
    used.length ? h('div', { class: 'filters' }, chip(null, 'Todo'), ...used.map((c) => chip(c.id, c.name))) : null,
    ...dayList(el, ctx, list),
    list.length ? null : h('p', { class: 'empty' }, 'No hay movimientos en este periodo. Toca + para anotar uno.'),
  ].filter((n) => n !== null))
}
