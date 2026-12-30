import type { ExpenseInput } from '../domain/expenses'
import { pressKey } from '../domain/money'
import { METHODS, type Currency, type PaymentMethod } from '../domain/types'
import type { Ctx } from './app'
import { categoryBadge, categoryColor, errorBox } from './common'
import { h } from './dom'

/** Formulario de gasto, para anotar y para editar. onSave devuelve el error, si lo hay. */
export function expenseForm(ctx: Ctx, initial: ExpenseInput, onSave: (input: ExpenseInput) => string | null,
  onChange: (input: ExpenseInput) => void = () => {}): HTMLElement {
  let currency: Currency = initial.currency
  let categoryId = initial.categoryId
  let method: PaymentMethod = initial.method

  const amount = h('input', { testid: 'monto', class: 'amount', inputmode: 'none', placeholder: '0',
    // El teclado propio va debajo; el del iPhone no debe abrirse.
    autocomplete: 'off', 'aria-label': 'Monto', value: initial.amount })
  const date = h('input', { testid: 'fecha', type: 'date', 'aria-label': 'Fecha', max: ctx.today(),
    value: initial.date })
  const note = h('input', { testid: 'nota', placeholder: 'Nota', 'aria-label': 'Nota', value: initial.note })
  const rate = initial.rate === undefined ? null
    : h('input', { testid: 'cambio', inputmode: 'decimal', value: initial.rate })
  const rateRow = rate && h('label', {}, 'Tipo de cambio de este gasto', rate)

  const read = (): ExpenseInput => ({ amount: amount.value, currency, categoryId, method,
    date: date.value, note: note.value, ...(rate && { rate: rate.value }) })
  const changed = () => onChange(read())
  for (const field of [amount, date, note]) field.addEventListener('input', changed)

  const currencyButton = h('button', { testid: 'moneda', class: 'currency', 'aria-label': 'Cambiar moneda',
    click: () => {
      currency = currency === 'PEN' ? 'USD' : 'PEN'
      paint()
      changed()
    } })

  const categories = ctx.get().categories
  const categoryButtons = categories
    .filter((c) => !c.hidden || c.id === initial.categoryId)
    .map((c) => h('button', { testid: `categoria-${c.id}`, class: 'category',
      style: categoryColor(categories, c.id), click: () => {
        categoryId = c.id
        paint()
        changed()
      } }, categoryBadge(categories, c.id), c.name))
  const methodButtons = METHODS.map((m) => h('button', { testid: `medio-${m.id}`, class: 'chip', click: () => {
    method = m.id
    paint()
    changed()
  } }, m.id === 'qr' ? 'QR' : m.name))

  const paint = () => {
    currencyButton.textContent = currency === 'PEN' ? 'S/' : '$'
    for (const b of categoryButtons)
      b.setAttribute('aria-pressed', String(b.dataset.testid === `categoria-${categoryId}`))
    for (const b of methodButtons) b.setAttribute('aria-pressed', String(b.dataset.testid === `medio-${method}`))
    if (rateRow) rateRow.hidden = currency !== 'USD'
  }
  paint()

  const error = errorBox()
  let saved = false
  const save = () => {
    // Un segundo toque sobre el formulario ya vaciado no es un error.
    if (saved || (!amount.value.trim() && !categoryId)) return
    const input = read()
    if (input.currency !== 'USD') delete input.rate
    const problem = onSave(input)
    saved = problem === null
    error.textContent = problem ?? ''
  }

  const keys = ['1', '2', '3', '4', '5', '6', '7', '8', '9', '.', '0', 'back'].map((key) => h('button', {
    testid: `tecla-${key === '.' ? 'punto' : key === 'back' ? 'borrar' : key}`,
    class: 'key',
    ...(key === 'back' && { 'aria-label': 'Borrar cifra' }),
    click: () => {
      amount.value = pressKey(amount.value, key)
      changed()
    },
  }, key === 'back' ? '⌫' : key))

  return h('div', { class: 'form' },
    h('div', { class: 'amount-row' }, currencyButton, amount),
    rateRow,
    h('div', { class: 'categories' }, ...categoryButtons),
    h('div', { class: 'chips', role: 'group', 'aria-label': 'Pagado con' }, ...methodButtons),
    h('div', { class: 'fields' }, date, note),
    h('div', { class: 'dock' },
      h('div', { class: 'keypad' }, ...keys),
    h('div', { class: 'savebar' }, error,
      h('button', { testid: 'guardar', class: 'primary', click: save }, 'Guardar gasto'))))
}
