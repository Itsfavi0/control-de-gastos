import { addBill, deleteBill, dueDay, isDue, isPaid, payBill, pendingMonth, skipBill } from '../domain/ledger'
import type { AppData, Bill } from '../domain/types'
import type { Ctx } from './app'
import { categoryBadge, errorBox, money, monthName, SAVE_ERROR } from './common'
import { h } from './dom'
import { accountName } from './list'

export function renderPagos(el: HTMLElement, ctx: Ctx): void {
  const data = ctx.get()
  const today = ctx.today()
  const bills = [...data.bills].sort((a, b) =>
    Number(isPaid(a, today)) - Number(isPaid(b, today)) || a.day - b.day)
  const pending = bills.filter((b) => !isPaid(b, today)).reduce((sum, b) => sum + b.amountCents, 0)

  el.replaceChildren(...[
    h('h1', {}, 'Pagos'),
    bills.length ? h('p', { class: 'subtotal' }, h('span', {}, 'Falta pagar este mes'),
      h('b', { testid: 'total' }, money(pending))) : null,
    ...bills.map((b) => row(ctx, b)),
    bills.length ? null : h('p', { class: 'empty' }, 'Guarda aquí la luz, el internet o tus suscripciones.'),
    newBill(ctx),
  ].filter((n) => n !== null))
}

function row(ctx: Ctx, bill: Bill): HTMLElement {
  const data = ctx.get()
  const today = ctx.today()
  const paid = isPaid(bill, today)
  const month = pendingMonth(bill)
  const day = dueDay(bill, month)
  const now = Number(today.slice(8))
  const late = month < today.slice(0, 7)
  const due = isDue(bill, today)
  const state = paid ? 'Listo este mes' : late ? `Venció el ${day} ${monthName(month)}`
    : now > day ? `Venció el ${day}` : now === day ? 'Vence hoy' : `El ${day}`
  const error = errorBox()
  const apply = (next: AppData, message?: string) => {
    if (!ctx.set(next)) return void (error.textContent = SAVE_ERROR)
    ctx.refresh()
    if (message) ctx.notify(message)
  }
  const pay = () => {
    const result = payBill(ctx.get(), bill.id, today)
    if (!result.ok) return void (error.textContent = result.error)
    apply(result.data, `Pagado: ${bill.name}`)
  }
  return h('article', { testid: `recibo-${bill.id}`, class: `bill${due ? ' due' : ''}` },
    categoryBadge(data.categories, bill.categoryId),
    h('span', {}, bill.name, h('small', {}, `${state}, ${accountName(data, bill.accountId)}`)),
    h('b', {}, money(bill.amountCents)),
    h('div', { class: 'bill-actions' },
      paid ? null : h('button', { testid: `pagar-${bill.id}`, class: 'pay', click: pay }, 'Pagar'),
      paid ? null : h('button', { testid: `omitir-${bill.id}`,
        click: () => apply(skipBill(ctx.get(), bill.id)) }, late ? `Omitir ${monthName(month)}` : 'Omitir este mes'),
      h('button', { testid: `quitar-${bill.id}`, class: 'danger', click: () => {
        if (confirm(`¿Quitar el pago ${bill.name}? Lo ya pagado se conserva.`)) apply(deleteBill(ctx.get(), bill.id))
      } }, 'Quitar')),
    error)
}

function newBill(ctx: Ctx): HTMLElement {
  const data = ctx.get()
  const name = h('input', { testid: 'recibo-nombre', placeholder: 'Por ejemplo, Internet' })
  const amount = h('input', { testid: 'recibo-monto', inputmode: 'decimal', placeholder: '0.00' })
  const day = h('input', { testid: 'recibo-dia', inputmode: 'numeric', placeholder: '1 a 31' })
  const category = h('select', { testid: 'recibo-categoria' },
    ...data.categories.filter((c) => !c.hidden).map((c) => h('option', { value: c.id }, c.name)))
  const account = h('select', { testid: 'recibo-cuenta' },
    ...data.accounts.map((a) => h('option', { value: a.id }, a.name)))
  account.value = data.accounts.find((a) => a.kind === 'debito')?.id ?? data.accounts[0]!.id
  const error = errorBox()
  const add = () => {
    const result = addBill(ctx.get(), { name: name.value, amount: amount.value, day: day.value,
      categoryId: category.value, accountId: account.value }, ctx.today())
    if (!result.ok) return void (error.textContent = result.error)
    if (!ctx.set(result.data)) return void (error.textContent = SAVE_ERROR)
    ctx.refresh()
    ctx.notify('Pago guardado')
  }
  return h('details', { class: 'group' }, h('summary', {}, 'Nuevo pago'),
    h('div', { class: 'stack' },
      h('label', {}, 'Nombre', name), h('label', {}, 'Monto en soles', amount), h('label', {}, 'Día del mes', day),
      h('label', {}, 'Categoría', category), h('label', {}, 'Se paga con', account),
      h('button', { testid: 'agregar-recibo', class: 'primary', click: add }, 'Guardar pago'), error))
}
