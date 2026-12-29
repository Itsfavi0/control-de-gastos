import { addDays } from '../domain/dates'
import { deleteExpense, expensesIn, totalPenCents, updateExpense } from '../domain/expenses'
import { formatPen } from '../domain/money'
import { listPeriods, type Period } from '../domain/periods'
import { versusPrevious } from '../domain/pace'
import { byCategory } from '../domain/summary'
import { METHODS, type AppData, type Expense, type ISODate } from '../domain/types'
import type { Ctx } from './app'
import { bar, categoryColor, errorBox, limitLine, perDayLine, SAVE_ERROR, shortDate } from './common'
import { h } from './dom'
import { expenseForm } from './form'

export function renderMes(el: HTMLElement, ctx: Ctx): void {
  const data = ctx.get()
  // El periodo de "antes del primer sueldo" solo aparece si tiene gastos.
  const periods = listPeriods(data.paydays).filter((p) => p.start !== null || expensesIn(data, p).length > 0)
  const index = Math.min(ctx.view.period, periods.length - 1)
  const period = periods[index]!
  const expenses = expensesIn(data, period)
  const total = totalPenCents(expenses)
  const step = (testid: string, label: string, name: string, to: number) => h('button',
    { testid, 'aria-label': name, disabled: to < 0 || to >= periods.length,
      click: () => { ctx.view.period = to; renderMes(el, ctx) } }, label)
  const days = [...new Set(expenses.map((e) => e.date))]

  el.replaceChildren(...[
    h('header', { class: 'band' },
      h('div', { class: 'period' },
        step('periodo-anterior', '‹', 'Periodo anterior', index + 1),
        h('span', { testid: 'periodo' }, periodName(period)),
        step('periodo-siguiente', '›', 'Periodo siguiente', index - 1)),
      h('div', { class: 'summary' },
        h('div', {}, h('span', {}, 'Gastado'), h('strong', { testid: 'total' }, formatPen(total)))),
      limitLine(total, data.limitCents),
      index === 0 ? perDayLine(total, data, ctx.today()) : null,
      comparisonLine(data, index, ctx.today())),
    expenses.length ? h('ul', { class: 'breakdown' }, ...byCategory(expenses, data.categories).map((c) =>
      h('li', { style: categoryColor(data.categories, c.id) },
        h('span', {}, c.name), h('b', {}, formatPen(c.cents)), bar(c.cents / total)))) : null,
    ...days.flatMap((day) => {
      const ofDay = expenses.filter((e) => e.date === day)
      return [
        h('h2', { testid: `dia-${day}`, class: 'day' },
          h('span', {}, dayName(day, ctx.today())), h('span', {}, formatPen(totalPenCents(ofDay)))),
        ...ofDay.map((e) => row(el, ctx, e)),
      ]
    }),
    expenses.length ? null : h('p', { class: 'empty' }, 'Aún no hay gastos en este periodo. Anota el primero en Anotar.'),
  ].filter((n) => n !== null))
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

function dayName(day: ISODate, today: ISODate): string {
  if (day === today) return 'Hoy'
  return day === addDays(today, -1) ? 'Ayer' : shortDate(day)
}

function row(el: HTMLElement, ctx: Ctx, e: Expense): HTMLElement {
  const data = ctx.get()
  const category = data.categories.find((c) => c.id === e.categoryId)?.name ?? 'Sin categoría'
  const method = METHODS.find((m) => m.id === e.method)!.name
  const amount = e.currency === 'PEN' ? formatPen(e.amountCents) : `$ ${(e.amountCents / 100).toFixed(2)}`
  return h('button', { testid: `gasto-${e.id}`, class: 'expense', style: categoryColor(data.categories, e.categoryId),
    click: () => renderEdit(el, ctx, e) },
    h('span', {}, category, h('small', {}, e.note ? `${method}, ${e.note}` : method)),
    h('b', {}, amount))
}

function renderEdit(el: HTMLElement, ctx: Ctx, e: Expense): void {
  const listPosition = window.scrollY
  const back = () => {
    ctx.refresh()
    window.scrollTo(0, listPosition)
  }
  ctx.view.editing = true
  const form = expenseForm(ctx,
    { amount: (e.amountCents / 100).toFixed(2), currency: e.currency, categoryId: e.categoryId,
      method: e.method, date: e.date, note: e.note, rate: String(e.rate ?? ctx.get().usdRate ?? '') },
    (input) => {
      const result = updateExpense(ctx.get(), e.id, input, ctx.today())
      if (!result.ok) return result.error
      if (!ctx.set(result.data)) return SAVE_ERROR
      back()
      ctx.notify('Cambios guardados')
      return null
    })
  const error = errorBox()
  const remove = () => {
    if (!confirm('¿Borrar este gasto?')) return
    if (!ctx.set(deleteExpense(ctx.get(), e.id))) return void (error.textContent = SAVE_ERROR)
    back()
    ctx.notify('Gasto borrado')
  }
  el.replaceChildren(
    h('h1', {}, 'Editar gasto'),
    form,
    error,
    h('div', { class: 'row edit-actions' },
      h('button', { click: back }, 'Cancelar'),
      h('button', { testid: 'borrar', class: 'danger', click: remove }, 'Borrar gasto')))
  window.scrollTo(0, 0)
}
