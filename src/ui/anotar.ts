import { addExpense, expensesIn, totalPenCents } from '../domain/expenses'
import { formatPen } from '../domain/money'
import { paydayReminderDue, periodFor } from '../domain/periods'
import type { Ctx } from './app'
import { backupNotice, limitLine, paydayForm, SAVE_ERROR } from './common'
import { h } from './dom'
import { expenseForm } from './form'

export function renderAnotar(el: HTMLElement, ctx: Ctx): void {
  const data = ctx.get()
  const today = ctx.today()
  const total = totalPenCents(expensesIn(data, periodFor(today, data.paydays)))

  const form = expenseForm(ctx,
    { amount: '', currency: 'PEN', categoryId: null, method: data.lastMethod, date: today, note: '' },
    (input) => {
      const result = addExpense(ctx.get(), input, ctx.today())
      if (!result.ok) return result.error
      if (!ctx.set(result.data)) return SAVE_ERROR
      ctx.refresh()
      return null
    })

  el.replaceChildren(...[
    h('header', {}, 'Desde tu último sueldo', h('strong', { testid: 'total' }, formatPen(total))),
    limitLine(total, data.limitCents),
    paydayReminderDue(data.paydays, today)
      ? h('div', { class: 'notice' }, '¿Ya te pagaron? Marca la fecha.', paydayForm(ctx, 'Ya me pagaron', 'ya-me-pagaron'))
      : null,
    backupNotice(ctx),
    form,
  ].filter((n) => n !== null))
}
