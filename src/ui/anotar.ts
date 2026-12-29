import { addExpense, expensesIn, totalPenCents } from '../domain/expenses'
import { formatPen } from '../domain/money'
import { paydayReminderDue, periodFor } from '../domain/periods'
import type { Ctx } from './app'
import { backupNotice, limitLine, paydayForm, perDayLine, SAVE_ERROR } from './common'
import { h } from './dom'
import { expenseForm } from './form'

export function renderAnotar(el: HTMLElement, ctx: Ctx): void {
  const data = ctx.get()
  const today = ctx.today()
  const expenses = expensesIn(data, periodFor(today, data.paydays))
  const total = totalPenCents(expenses)
  const draft = ctx.view.draft

  const form = expenseForm(ctx,
    draft ? { ...draft, date: draft.date || today }
      : { amount: '', currency: 'PEN', categoryId: null, method: data.lastMethod, date: today, note: '' },
    (input) => {
      const result = addExpense(ctx.get(), input, ctx.today())
      if (!result.ok) return result.error
      if (!ctx.set(result.data)) return SAVE_ERROR
      const added = result.data.expenses.at(-1)!
      const category = result.data.categories.find((c) => c.id === added.categoryId)!.name
      ctx.view.draft = null
      ctx.refresh()
      ctx.notify(`Guardado: ${formatPen(totalPenCents([added]))} en ${category}`)
      return null
    },
    // Una fecha igual a hoy se guarda vacía para que siga siendo "hoy" mañana.
    (input) => { ctx.view.draft = { ...input, date: input.date === ctx.today() ? '' : input.date } })

  el.replaceChildren(...[
    h('header', { class: 'band' },
      h('div', { class: 'summary' },
        h('div', {}, h('span', {}, 'Desde tu último sueldo'), h('strong', { testid: 'total' }, formatPen(total))),
        h('div', {}, h('span', {}, 'Hoy'),
          h('b', { testid: 'hoy' }, formatPen(totalPenCents(expenses.filter((e) => e.date === today)))))),
      limitLine(total, data.limitCents),
      perDayLine(total, data, today)),
    paydayReminderDue(data.paydays, today)
      ? h('div', { class: 'notice' }, '¿Ya te pagaron? Marca la fecha.', paydayForm(ctx, 'Ya me pagaron', 'ya-me-pagaron'))
      : null,
    backupNotice(ctx),
    form,
  ].filter((n) => n !== null))
}
