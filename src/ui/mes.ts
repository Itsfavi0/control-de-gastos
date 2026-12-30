import { expensesIn, totalPenCents } from '../domain/expenses'
import { formatPen } from '../domain/money'
import { versusPrevious } from '../domain/pace'
import { listPeriods, type Period } from '../domain/periods'
import { byCategory } from '../domain/summary'
import type { AppData, ISODate } from '../domain/types'
import type { Ctx } from './app'
import { bar, categoryColor, limitLine, perDayLine, shortDate } from './common'
import { h } from './dom'
import { dayList } from './list'

export function renderMes(el: HTMLElement, ctx: Ctx): void {
  const data = ctx.get()
  // El periodo de "antes del primer sueldo" solo aparece si tiene gastos.
  const periods = listPeriods(data.paydays).filter((p) => p.start !== null || expensesIn(data, p).length > 0)
  const index = Math.min(ctx.view.period, periods.length - 1)
  const period = periods[index]!
  const expenses = expensesIn(data, period)
  const total = totalPenCents(expenses)
  const step = (testid: string, label: string, name: string, to: number) => h('button',
    { testid, class: 'round', 'aria-label': name, disabled: to < 0 || to >= periods.length,
      click: () => { ctx.view.period = to; renderMes(el, ctx) } }, label)
  const categories = byCategory(expenses, data.categories)

  el.replaceChildren(...[
    h('header', { class: 'band' },
      h('div', { class: 'period' },
        step('periodo-anterior', '‹', 'Periodo anterior', index + 1),
        h('span', { testid: 'periodo' }, periodName(period)),
        step('periodo-siguiente', '›', 'Periodo siguiente', index - 1)),
      h('div', { class: 'band-center' }, h('span', {}, 'Gastado'),
        h('strong', { testid: 'total', class: 'total' }, formatPen(total))),
      limitLine(total, data.limitCents),
      index === 0 ? perDayLine(total, data, ctx.today()) : null,
      comparisonLine(data, index, ctx.today())),
    categories.length ? donut(data, categories, total) : null,
    categories.length ? h('ul', { class: 'breakdown' }, ...categories.map((c) =>
      h('li', { style: categoryColor(data.categories, c.id) },
        h('span', {}, c.name), h('b', {}, formatPen(c.cents)), bar(c.cents / total)))) : null,
    ...dayList(el, ctx, expenses),
    expenses.length ? null : h('p', { class: 'empty' }, 'Aún no hay gastos en este periodo. Toca + para anotar.'),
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
    : `${formatPen(Math.abs(diffCents))} ${diffCents > 0 ? 'más' : 'menos'} que ${than}`
  return h('p', { testid: 'comparacion', class: 'comparison' }, text)
}

function periodName(p: Period): string {
  if (p.start === null) return 'Antes del primer sueldo'
  return `${shortDate(p.start)} – ${p.end ? shortDate(p.end) : 'hoy'}`
}
