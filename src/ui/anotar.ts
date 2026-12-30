import { addExpense, totalPenCents } from '../domain/expenses'
import { formatPen } from '../domain/money'
import type { Ctx } from './app'
import { SAVE_ERROR, screenBar } from './common'
import { expenseForm } from './form'

export function renderAnotar(el: HTMLElement, ctx: Ctx): void {
  const data = ctx.get()
  const today = ctx.today()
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
      ctx.back()
      ctx.notify(`Guardado: ${formatPen(totalPenCents([added]))} en ${category}`)
      return null
    },
    // Una fecha igual a hoy se guarda vacía para que siga siendo "hoy" mañana.
    (input) => { ctx.view.draft = { ...input, date: input.date === ctx.today() ? '' : input.date } })

  el.replaceChildren(screenBar('Nuevo gasto', () => ctx.back()), form)
}
