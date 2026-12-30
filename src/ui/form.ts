import type { EntryInput, EntryKind } from '../domain/ledger'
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
  { kindSlot = null as HTMLElement | null, onChange = (_: EntryInput) => {} } = {}): HTMLElement {
  let { kind, categoryId, accountId, toId, salary } = initial
  let currency: Currency = initial.currency

  const data = ctx.get()
  const amount = h('input', { testid: 'monto', class: 'amount',
    inputmode: 'decimal', enterkeyhint: 'done', placeholder: '0', autocomplete: 'off', 'aria-label': 'Monto', value: initial.amount })
  const date = h('input', { testid: 'fecha', type: 'date', 'aria-label': 'Fecha', max: ctx.today(), value: initial.date })
  const note = h('input', { testid: 'nota', class: 'note', placeholder: 'Añadir nota', 'aria-label': 'Nota', value: initial.note })
  const rate = initial.rate === undefined ? null
    : h('input', { testid: 'cambio', inputmode: 'decimal', value: initial.rate })
  const rateRow = rate && h('label', {}, 'Tipo de cambio', rate)

  const read = (): EntryInput => ({ kind, amount: amount.value, currency, categoryId, accountId, toId,
    date: date.value, note: note.value, salary, ...(rate && { rate: rate.value }) })
  const changed = () => onChange(read())
  for (const field of [amount, date, note]) field.addEventListener('input', changed)

  // Cada fila muestra lo elegido; al tocarla se despliega su lista y se guarda el teclado.
  let openList: string | null = null
  const choose = (apply: () => void) => () => {
    apply()
    openList = null
    paint()
    changed()
  }
  const choice = (id: string, label: string, ...options: HTMLElement[]) => {
    const value = h('b')
    const name = h('span', {}, label)
    const row = h('button', { testid: `fila-${id}`, class: 'line', click: () => {
      amount.blur()
      note.blur()
      openList = openList === id ? null : id
      paint()
    } }, name, value)
    const list = h('div', { testid: `lista-${id}`, class: 'options' }, ...options)
    return { id, row, list, name, value, box: h('div', { class: 'choice' }, row, list) }
  }

  const currencyButton = h('button', { testid: 'moneda', class: 'currency', 'aria-label': 'Cambiar moneda',
    click: () => {
      currency = currency === 'PEN' ? 'USD' : 'PEN'
      paint()
      changed()
    } })

  const kindButtons = ENTRY_KINDS.map((k) => h('button', { testid: `tipo-${k.id}`, class: 'option',
    click: choose(() => { kind = k.id }) }, k.name))
  const categoryButtons = data.categories
    .filter((c) => !c.hidden || c.id === initial.categoryId)
    .map((c) => h('button', { testid: `categoria-${c.id}`, class: 'option',
      click: choose(() => { categoryId = c.id }) }, categoryBadge(data.categories, c.id), c.name))
  const accountButtons = data.accounts.map((a) => h('button', { testid: `cuenta-${a.id}`, class: 'option',
    click: choose(() => { accountId = a.id }) }, a.name))
  const targetButtons = data.accounts.map((a) => h('button', { testid: `destino-${a.id}`, class: 'option',
    click: choose(() => { toId = a.id }) }, a.name))

  const kindChoice = choice('tipo', '', ...kindButtons)
  const category = choice('categoria', 'Categoría', ...categoryButtons)
  const from = choice('cuenta', 'Cuenta', ...accountButtons)
  const to = choice('destino', 'Hacia', ...targetButtons)
  const choices = [kindChoice, category, from, to]
  const salaryButton = h('button', { testid: 'sueldo', class: 'line toggle', click: () => {
    salary = !salary
    paint()
    changed()
  } }, h('span', {}, 'Es mi sueldo'), h('i', { 'aria-hidden': 'true' }))

  const save = h('button', { testid: 'guardar', class: 'primary' })
  const press = (buttons: HTMLElement[], testid: string) => {
    for (const b of buttons) b.setAttribute('aria-pressed', String(b.dataset.testid === testid))
  }
  const nameOf = (list: { id: string; name: string }[], id: string | null) =>
    list.find((item) => item.id === id)?.name ?? 'Elegir'
  const paint = () => {
    currencyButton.textContent = currency === 'PEN' || kind === 'transferencia' ? 'S/' : '$'
    currencyButton.disabled = kind === 'transferencia'
    press(kindButtons, `tipo-${kind}`)
    press(categoryButtons, `categoria-${categoryId}`)
    press(accountButtons, `cuenta-${accountId}`)
    press(targetButtons, `destino-${toId}`)
    salaryButton.setAttribute('aria-pressed', String(salary))
    kindChoice.value.textContent = nameOf(ENTRY_KINDS, kind)
    category.value.textContent = nameOf(data.categories, categoryId)
    from.value.textContent = nameOf(data.accounts, accountId)
    to.value.textContent = nameOf(data.accounts, toId)
    from.name.textContent = kind === 'gasto' ? 'Cuenta' : kind === 'ingreso' ? 'Entra a' : 'Desde'
    category.box.hidden = kind !== 'gasto'
    to.box.hidden = kind !== 'transferencia'
    salaryButton.hidden = kind !== 'ingreso'
    for (const c of choices) {
      c.list.hidden = openList !== c.id
      c.row.setAttribute('aria-expanded', String(openList === c.id))
    }
    if (rateRow) rateRow.hidden = currency !== 'USD' || kind === 'transferencia'
    save.textContent = `Guardar ${kind}`
  }
  paint()
  // Al editar, el tipo no se cambia y el título lo dice la cabecera.
  kindSlot?.append(kindChoice.box)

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

  return h('div', { class: 'form' },
    h('div', { class: 'amount-row' }, currencyButton, amount, h('span')),
    note,
    rateRow,
    h('div', { class: 'lines' },
      category.box,
      from.box,
      to.box,
      h('label', { class: 'line' }, h('span', {}, 'Fecha'), date),
      salaryButton),
    h('div', { class: 'dock' }, h('div', { class: 'savebar' }, error, save)))
}
