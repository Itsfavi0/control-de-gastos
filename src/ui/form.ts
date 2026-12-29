import type { ExpenseInput } from '../domain/expenses'
import { METHODS, type Currency, type PaymentMethod } from '../domain/types'
import type { Ctx } from './app'
import { errorBox } from './common'
import { h } from './dom'

/** Formulario de gasto, para anotar y para editar. onSave devuelve el error, si lo hay. */
export function expenseForm(ctx: Ctx, initial: ExpenseInput, onSave: (input: ExpenseInput) => string | null):
  HTMLElement {
  let currency: Currency = initial.currency
  let categoryId = initial.categoryId

  const amount = h('input', { testid: 'monto', class: 'amount', inputmode: 'decimal', placeholder: '0.00',
    autocomplete: 'off', 'aria-label': 'Monto', value: initial.amount })
  const currencyButton = h('button', { testid: 'moneda', class: 'currency', click: () => {
    currency = currency === 'PEN' ? 'USD' : 'PEN'
    paintCurrency()
  } })
  const paintCurrency = () => { currencyButton.textContent = currency === 'PEN' ? 'S/' : '$' }
  paintCurrency()

  const buttons = ctx.get().categories
    .filter((c) => !c.hidden || c.id === initial.categoryId)
    .map((c) => h('button', { testid: `categoria-${c.id}`, class: 'category', click: () => {
      categoryId = c.id
      paintCategories()
    } }, c.name))
  const paintCategories = () => buttons.forEach((b) =>
    b.setAttribute('aria-pressed', String(b.dataset.testid === `categoria-${categoryId}`)))
  paintCategories()

  const method = h('select', { testid: 'medio' },
    ...METHODS.map((m) => h('option', { value: m.id }, m.name)))
  method.value = initial.method
  const date = h('input', { testid: 'fecha', type: 'date', max: ctx.today(), value: initial.date })
  const note = h('input', { testid: 'nota', placeholder: 'Nota (opcional)', value: initial.note })
  const error = errorBox()

  const save = () => {
    // Un segundo toque sobre el formulario ya vaciado no es un error.
    if (!amount.value.trim() && !categoryId) return
    error.textContent = onSave({ amount: amount.value, currency, categoryId,
      method: method.value as PaymentMethod, date: date.value, note: note.value }) ?? ''
  }

  return h('div', { class: 'form' },
    h('div', { class: 'amount-row' }, currencyButton, amount),
    h('div', { class: 'categories' }, ...buttons),
    h('label', {}, 'Pagado con', method),
    h('label', {}, 'Fecha', date),
    note,
    error,
    h('button', { testid: 'guardar', class: 'primary', click: save }, 'Guardar'))
}
