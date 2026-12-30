import { expensesIn, totalPenCents } from '../domain/expenses'
import { formatPen } from '../domain/money'
import { paydayReminderDue, periodFor } from '../domain/periods'
import type { Ctx } from './app'
import { backupNotice, icon, limitLine, paydayForm, perDayLine } from './common'
import { h } from './dom'
import { dayList } from './list'

/** Cuántos gastos se ven en Inicio antes de mandar al resumen. */
const RECENT = 8

export function renderInicio(el: HTMLElement, ctx: Ctx): void {
  const data = ctx.get()
  const today = ctx.today()
  const expenses = expensesIn(data, periodFor(today, data.paydays))
  const total = totalPenCents(expenses)
  const list = dayList(el, ctx, expenses, RECENT)
  const shown = list.filter((n) => n.classList.contains('expense')).length

  el.replaceChildren(...[
    h('header', { class: 'band' },
      h('div', { class: 'band-top' },
        h('span', {}, 'Desde tu último sueldo'),
        h('button', { testid: 'tab-ajustes', class: 'round', 'aria-label': 'Ajustes', click: () => ctx.go('ajustes') },
          icon('M4 7h10M18 7h2M4 17h2M10 17h10M16 5v4M8 15v4'))),
      h('strong', { testid: 'total', class: 'total' }, formatPen(total)),
      limitLine(total, data.limitCents),
      perDayLine(total, data, today),
      h('p', { class: 'today' }, 'Hoy ',
        h('b', { testid: 'hoy' }, formatPen(totalPenCents(expenses.filter((e) => e.date === today)))))),
    paydayReminderDue(data.paydays, today)
      ? h('div', { class: 'notice' }, '¿Ya te pagaron? Marca la fecha.', paydayForm(ctx, 'Ya me pagaron', 'ya-me-pagaron'))
      : null,
    backupNotice(ctx),
    ...list,
    shown < expenses.length
      ? h('button', { testid: 'ver-todo', class: 'more', click: () => ctx.go('mes') }, `Ver los ${expenses.length} gastos`)
      : null,
    expenses.length ? null : h('p', { class: 'empty' }, 'Sin gastos desde tu último sueldo. Toca + para anotar el primero.'),
  ].filter((n) => n !== null))
}
