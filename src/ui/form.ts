import type { EntryInput, EntryKind } from '../domain/ledger'
import { pressKey } from '../domain/money'
import type { Currency } from '../domain/types'
import type { Ctx } from './app'
import { categoryBadge, errorBox } from './common'
import { h } from './dom'

const ENTRY_KINDS: { id: EntryKind; name: string }[] = [
  { id: 'gasto', name: 'Gasto' },
  { id: 'ingreso', name: 'Ingreso' },
  { id: 'transferencia', name: 'Transferencia' },
]

/** Formulario para anotar y para editar. onSave devuelve el error, si lo hay. */
export function entryForm(ctx: Ctx, initial: EntryInput, onSave: (input: EntryInput) => string | null,
  { fixedKind = false, onChange = (_: EntryInput) => {} } = {}): HTMLElement {
  let { kind, categoryId, accountId, toId, salary } = initial
  let currency: Currency = initial.currency

  const data = ctx.get()
  const amount = h('input', { testid: 'monto', class: 'amount',
    // El teclado propio va debajo; el del iPhone no debe abrirse.
    inputmode: 'none', placeholder: '0', autocomplete: 'off', 'aria-label': 'Monto', value: initial.amount })
  const date = h('input', { testid: 'fecha', type: 'date', 'aria-label': 'Fecha', max: ctx.today(), value: initial.date })
  const note = h('input', { testid: 'nota', placeholder: 'Nota', 'aria-label': 'Nota', value: initial.note })
  const rate = initial.rate === undefined ? null
    : h('input', { testid: 'cambio', inputmode: 'decimal', value: initial.rate })
  const rateRow = rate && h('label', {}, 'Tipo de cambio', rate)

  const read = (): EntryInput => ({ kind, amount: amount.value, currency, categoryId, accountId, toId,
    date: date.value, note: note.value, salary, ...(rate && { rate: rate.value }) })
  const changed = () => onChange(read())
  for (const field of [amount, date, note]) field.addEventListener('input', changed)

  const choose = (apply: () => void) => () => {
    apply()
    paint()
    changed()
  }

  const currencyButton = h('button', { testid: 'moneda', class: 'currency', 'aria-label': 'Cambiar moneda',
    click: choose(() => { currency = currency === 'PEN' ? 'USD' : 'PEN' }) })

  const kindButtons = ENTRY_KINDS.map((k) => h('button', { testid: `tipo-${k.id}`, class: 'segment',
    click: choose(() => { kind = k.id }) }, k.name))

  const categoryButtons = data.categories
    .filter((c) => !c.hidden || c.id === initial.categoryId)
    .map((c) => h('button', { testid: `categoria-${c.id}`, class: 'category',
      click: choose(() => { categoryId = c.id }) }, categoryBadge(data.categories, c.id), c.name))
  const accountButtons = data.accounts.map((a) => h('button', { testid: `cuenta-${a.id}`, class: 'chip',
    click: choose(() => { accountId = a.id }) }, a.name))
  const targetButtons = data.accounts.map((a) => h('button', { testid: `destino-${a.id}`, class: 'chip',
    click: choose(() => { toId = a.id }) }, a.name))
  const salaryButton = h('button', { testid: 'sueldo', class: 'chip toggle',
    click: choose(() => { salary = !salary }) }, 'Es mi sueldo')

  const group = (label: string, cls: string, ...children: HTMLElement[]) =>
    h('div', { class: 'picker', role: 'group', 'aria-label': label },
      h('span', {}, label), h('div', { class: cls }, ...children))
  const categoryGroup = group('Categoría', 'strip', ...categoryButtons)
  const fromGroup = group('Cuenta', 'strip', ...accountButtons)
  const toGroup = group('Hacia', 'strip', ...targetButtons)

  const save = h('button', { testid: 'guardar', class: 'primary' })
  const press = (buttons: HTMLElement[], testid: string) => {
    for (const b of buttons) b.setAttribute('aria-pressed', String(b.dataset.testid === testid))
  }
  const paint = () => {
    currencyButton.textContent = currency === 'PEN' || kind === 'transferencia' ? 'S/' : '$'
    currencyButton.disabled = kind === 'transferencia'
    press(kindButtons, `tipo-${kind}`)
    press(categoryButtons, `categoria-${categoryId}`)
    press(accountButtons, `cuenta-${accountId}`)
    press(targetButtons, `destino-${toId}`)
    salaryButton.setAttribute('aria-pressed', String(salary))
    categoryGroup.hidden = kind !== 'gasto'
    toGroup.hidden = kind !== 'transferencia'
    salaryButton.hidden = kind !== 'ingreso'
    fromGroup.querySelector('span')!.textContent =
      kind === 'gasto' ? 'Cuenta' : kind === 'ingreso' ? 'Entra a' : 'Desde'
    if (rateRow) rateRow.hidden = currency !== 'USD' || kind === 'transferencia'
    save.textContent = `Guardar ${kind}`
  }
  paint()

  const error = errorBox()
  let saved = false
  save.addEventListener('click', () => {
    // Un segundo toque sobre el formulario ya guardado no debe repetirlo.
    if (saved) return
    const input = read()
    if (input.currency !== 'USD') delete input.rate
    const problem = onSave(input)
    saved = problem === null
    error.textContent = problem ?? ''
  })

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
    fixedKind ? null : h('div', { class: 'segments' }, ...kindButtons),
    h('div', { class: 'amount-row' }, currencyButton, amount),
    rateRow,
    categoryGroup,
    fromGroup,
    toGroup,
    salaryButton,
    h('div', { class: 'fields' }, date, note),
    h('div', { class: 'dock' },
      h('div', { class: 'keypad' }, ...keys),
      h('div', { class: 'savebar' }, error, save)))
}
