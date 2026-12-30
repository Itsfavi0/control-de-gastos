import { addAccount, balanceCents, setBalance, totalBalance } from '../domain/ledger'
import { parseAmount } from '../domain/money'
import { KINDS, type Account, type AccountKind, type AppData } from '../domain/types'
import type { Ctx } from './app'
import { errorBox, icon, money, PATHS, SAVE_ERROR } from './common'
import { h } from './dom'

export function renderCuentas(el: HTMLElement, ctx: Ctx): void {
  const data = ctx.get()
  el.replaceChildren(
    h('h1', {}, 'Cuentas'),
    h('p', { class: 'subtotal' }, h('span', {}, 'Saldo total'), h('b', { testid: 'total' }, totalBalance(data) === null ? 'S/ —' : money(totalBalance(data)!))),
    h('div', { class: 'deck' }, ...data.accounts.map((a) => card(ctx, a))),
    newAccount(ctx))
}

/** El tipo solo se dice si el nombre no lo dice ya. */
function kindName(account: Account): HTMLElement | null {
  const kind = KINDS.find((k) => k.id === account.kind)!.name
  return account.name === kind ? null : h('small', {}, kind)
}

const used = (data: AppData, id: string) =>
  [...data.expenses, ...data.incomes, ...data.bills].some((m) => m.accountId === id)
  || data.transfers.some((t) => t.fromId === id || t.toId === id)

function card(ctx: Ctx, account: Account): HTMLElement {
  const data = ctx.get()
  const credit = account.kind === 'credito'
  const balance = balanceCents(data, account.id)
  const open = ctx.view.open === `cuenta-${account.id}`
  const error = errorBox()
  // En una tarjeta de crédito se escribe la deuda, en positivo.
  const shown = account.openingCents === null || ctx.view.concealed ? ''
    : ((credit ? -balance : balance) / 100).toFixed(2)
  const input = h('input', { testid: `saldo-${account.id}`, inputmode: 'decimal', placeholder: '0.00', value: shown })
  const save = () => {
    const raw = input.value.trim()
    const negative = raw.startsWith('-')
    const digits = negative ? raw.slice(1) : raw
    const cents = /^0([.,]0{1,2})?$/.test(digits) ? 0 : parseAmount(digits)
    if (cents === null) return void (error.textContent = 'Escribe un monto válido, sin separador de miles')
    const signed = negative ? -cents : cents
    const result = setBalance(ctx.get(), account.id, credit ? -signed : signed)
    if (!result.ok) return void (error.textContent = result.error)
    if (!ctx.set(result.data)) return void (error.textContent = SAVE_ERROR)
    ctx.view.open = null
    ctx.refresh()
    ctx.notify('Saldo guardado')
  }
  const remove = () => {
    if (!confirm(`¿Quitar la cuenta ${account.name}?`)) return
    const now = ctx.get()
    if (!ctx.set({ ...now, accounts: now.accounts.filter((a) => a.id !== account.id) }))
      return void (error.textContent = SAVE_ERROR)
    ctx.refresh()
  }

  return h('article', { class: `bank ${account.kind}` },
    h('button', { testid: `tarjeta-${account.id}`, class: 'bank-head', 'aria-expanded': String(open),
      click: () => {
        ctx.view.open = open ? null : `cuenta-${account.id}`
        ctx.refresh()
      } },
      icon(account.kind === 'efectivo' ? PATHS.cash : account.kind === 'debito' ? PATHS.bank : PATHS.card),
      h('span', {}, account.name, kindName(account)),
      h('b', {}, account.openingCents === null ? 'Falta saldo'
        : credit && balance <= 0 ? `Debes ${money(-balance)}` : money(balance))),
    open ? h('div', { class: 'bank-body' },
      h('label', {}, credit ? 'Cuánto debes hoy' : 'Cuánto tienes hoy', input),
      h('button', { testid: `guardar-saldo-${account.id}`, click: save }, 'Guardar saldo'),
      h('p', { class: 'hint' }, 'Si luego anotas algo anterior a hoy, vuelve a guardar tu saldo.'),
      !used(data, account.id) && data.accounts.length > 1
        ? h('button', { testid: `borrar-cuenta-${account.id}`, click: remove }, 'Quitar cuenta') : null,
      error) : null)
}

function newAccount(ctx: Ctx): HTMLElement {
  const name = h('input', { testid: 'nueva-cuenta', placeholder: 'Nombre', 'aria-label': 'Nombre de la cuenta' })
  const kind = h('select', { testid: 'tipo-cuenta', 'aria-label': 'Tipo de cuenta' },
    ...KINDS.map((k) => h('option', { value: k.id }, k.name)))
  const error = errorBox()
  const add = () => {
    const result = addAccount(ctx.get(), name.value, kind.value as AccountKind)
    if (!result.ok) return void (error.textContent = result.error)
    if (!ctx.set(result.data)) return void (error.textContent = SAVE_ERROR)
    ctx.view.open = `cuenta-${result.data.accounts.at(-1)!.id}`
    ctx.refresh()
  }
  return h('details', { class: 'group' }, h('summary', {}, 'Añadir cuenta'),
    h('div', { class: 'stack' }, name, kind, h('button', { testid: 'agregar-cuenta', click: add }, 'Añadir'), error))
}
