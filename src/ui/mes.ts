import { expensesIn, totalPenCents } from '../domain/expenses'
import { versusPrevious } from '../domain/pace'
import { byCategory } from '../domain/summary'
import type { AppData, ISODate } from '../domain/types'
import type { Ctx } from './app'
import { bar, categoryBadge, categoryColor, limitLine, money, perDayLine, periodStepper, shownPeriods } from './common'
import { h } from './dom'

export function renderMes(el: HTMLElement, ctx: Ctx): void {
  const data = ctx.get()
  const periods = shownPeriods(data)
  const index = Math.min(ctx.view.period, periods.length - 1)
  const expenses = expensesIn(data, periods[index]!)
  const total = totalPenCents(expenses)
  const categories = byCategory(expenses, data.categories)

  el.replaceChildren(...[
    h('h1', {}, 'Resumen'),
    periodStepper(periods, index, (to) => { ctx.view.period = to; renderMes(el, ctx) }),
    h('div', { class: 'card' },
      h('p', { class: 'subtotal' }, h('span', {}, 'Gastado'), h('b', { testid: 'total' }, money(total))),
      index === 0 ? h('p', { class: 'comparison' }, 'Hoy ', h('b', { testid: 'hoy' },
        money(totalPenCents(expenses.filter((e) => e.date === ctx.today()))))) : null,
      limitLine(total, data.limitCents),
      index === 0 ? perDayLine(total, data, ctx.today()) : null,
      comparisonLine(data, index, ctx.today())),
    categories.length ? donut(data, categories, total) : null,
    categories.length ? h('ul', { class: 'breakdown' }, ...categories.map((c) =>
      h('li', { style: categoryColor(data.categories, c.id) },
        categoryBadge(data.categories, c.id),
        h('span', {}, c.name), h('b', {}, money(c.cents)), bar(c.cents / total)))) : null,
    expenses.length ? null : h('p', { class: 'empty' }, 'No hay gastos en este periodo. Toca + para anotar uno.'),
  ].filter((n) => n !== null))
}

/** Reparto del total por categoría; en el centro, la que más pesa. */
function donut(data: AppData, categories: { id: string; name: string; cents: number }[], total: number): HTMLElement {
  let from = 0
  const slices = categories.map((c) => {
    const to = from + (c.cents / total) * 100
    const hue = categoryColor(data.categories, c.id).split(':')[1]
    const slice = `hsl(${hue} 62% var(--mark)) ${from.toFixed(2)}% ${to.toFixed(2)}%`
    from = to
    return slice
  })
  const top = categories[0]!
  return h('div', { class: 'donut', style: `background:conic-gradient(${slices.join(',')})` },
    h('p', { testid: 'mayor' }, h('b', {}, `${Math.round((top.cents / total) * 100)}%`), h('span', {}, top.name)))
}

function comparisonLine(data: AppData, index: number, today: ISODate): HTMLElement | null {
  const result = versusPrevious(data.expenses, data.paydays, index, today)
  if (!result) return null
  const { diffCents, sameDays } = result
  const than = sameDays ? 'a estas alturas del periodo anterior' : 'en el periodo anterior'
  const text = diffCents === 0 ? `Igual que ${than}`
    : `${money(Math.abs(diffCents))} ${diffCents > 0 ? 'más' : 'menos'} que ${than}`
  return h('p', { testid: 'comparacion', class: 'comparison' }, text)
}
