import { expensesIn, totalPenCents } from '../domain/expenses'
import { paydayReminderDue } from '../domain/periods'
import type { Ctx } from './app'
import { backupNotice, icon, limitLine, money, paydayForm, perDayLine, periodName, shownPeriods } from './common'
import { h } from './dom'
import { dayList } from './list'

/** Cuántos gastos se ven en Inicio antes de mandar al historial. */
const RECENT = 8

export function renderInicio(el: HTMLElement, ctx: Ctx): void {
  const data = ctx.get()
  const today = ctx.today()
  const periods = shownPeriods(data)
  const index = Math.min(ctx.view.period, periods.length - 1)
  const only = ctx.view.category
  const all = expensesIn(data, periods[index]!)
  const expenses = only ? all.filter((e) => e.categoryId === only) : all
  const total = totalPenCents(expenses)
  const list = dayList(el, ctx, expenses, RECENT)
  const shown = list.filter((n) => n.classList.contains('expense')).length
  const current = index === 0

  const quick = (testid: string, name: string, path: string, click: () => void) =>
    h('button', { testid, class: 'round', 'aria-label': name, click }, icon(path))

  const periodSelect = h('select', { testid: 'filtro-periodo', 'aria-label': 'Periodo' },
    ...periods.map((p, i) => h('option', { value: String(i) }, periodName(p))))
  periodSelect.value = String(index)
  periodSelect.addEventListener('change', () => { ctx.view.period = Number(periodSelect.value); ctx.refresh() })

  const categorySelect = h('select', { testid: 'filtro-categoria', 'aria-label': 'Categoría' },
    h('option', { value: '' }, 'Todo'),
    ...data.categories.map((c) => h('option', { value: c.id }, c.name)))
  categorySelect.value = only ?? ''
  categorySelect.addEventListener('change', () => { ctx.view.category = categorySelect.value || null; ctx.refresh() })

  el.replaceChildren(...[
    h('header', { class: 'hero' },
      h('div', { class: 'hero-label' },
        h('span', {}, 'Gastado'),
        h('button', { testid: 'ocultar-montos', class: 'eye', 'aria-pressed': String(ctx.view.concealed),
          'aria-label': ctx.view.concealed ? 'Mostrar montos' : 'Ocultar montos', click: () => ctx.toggleConcealed() },
          icon(ctx.view.concealed
            ? 'M3 3l18 18M10.6 6.1A10 10 0 0112 6c6 0 9 6 9 6a15 15 0 01-2.5 3.2M6.5 7.6C4.2 9.2 3 12 3 12s3 6 9 6a9 9 0 003.4-.7'
            : 'M3 12s3-6 9-6 9 6 9 6-3 6-9 6-9-6-9-6zM12 14.5a2.5 2.5 0 100-5 2.5 2.5 0 000 5z'))),
      h('strong', { testid: 'total', class: 'total' }, money(total)),
      h('div', { class: 'quick' },
        quick('ir-resumen', 'Ver resumen', 'M12 3a9 9 0 109 9h-9z M15 3.5A9 9 0 0120.5 9H15z', () => ctx.go('mes')),
        quick('ir-tope', 'Cambiar el tope', 'M12 21a9 9 0 100-18 9 9 0 000 18zM12 16a4 4 0 100-8 4 4 0 000 8z', () => {
          ctx.view.open = 'tope'
          ctx.go('ajustes')
        }))),
    current && !only
      ? h('div', { class: 'facts' }, limitLine(total, data.limitCents), perDayLine(total, data, today))
      : null,
    h('div', { class: 'pills' },
      current ? h('p', { class: 'pill' }, 'Hoy ',
        h('b', { testid: 'hoy' }, money(totalPenCents(expenses.filter((e) => e.date === today))))) : null,
      periodSelect, categorySelect),
    paydayReminderDue(data.paydays, today)
      ? h('div', { class: 'notice' }, '¿Ya te pagaron? Marca la fecha.', paydayForm(ctx, 'Ya me pagaron', 'ya-me-pagaron'))
      : null,
    backupNotice(ctx),
    expenses.length ? h('div', { class: 'section-head' },
      h('h2', {}, 'Gastos recientes'),
      h('button', { testid: 'ver-todo', class: 'link', click: () => ctx.go('historial') }, 'Ver todo')) : null,
    ...list,
    shown < expenses.length ? h('p', { class: 'empty' }, `Hay ${expenses.length - shown} gastos más en el historial.`) : null,
    expenses.length ? null : h('p', { class: 'empty' }, 'No hay gastos aquí. Toca + para anotar uno.'),
  ].filter((n) => n !== null))
}
