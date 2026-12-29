import { parseAmount } from '../domain/money'
import { addPayday } from '../domain/periods'
import type { ISODate } from '../domain/types'
import type { Ctx } from './app'
import { backupButton, backupNotice, restoreControl, SAVE_ERROR } from './common'
import { h } from './dom'

export function renderAjustes(el: HTMLElement, ctx: Ctx): void {
  el.replaceChildren(...[
    backupNotice(ctx),
    limitSection(ctx),
    rateSection(ctx),
    paydaySection(ctx),
    h('div', { class: 'stack' }, h('h2', {}, 'Respaldo'),
      backupButton(ctx), restoreControl((restored) => ctx.set(restored), ctx)),
  ].filter((n) => n !== null))
}

function limitSection(ctx: Ctx): HTMLElement {
  const limit = ctx.get().limitCents
  const input = h('input', { testid: 'tope-monto', inputmode: 'decimal', placeholder: 'Sin tope',
    value: limit === null ? '' : (limit / 100).toFixed(2) })
  const error = h('p', { class: 'error', role: 'alert' })
  const save = () => {
    const limitCents = input.value.trim() === '' ? null : parseAmount(input.value)
    if (input.value.trim() !== '' && limitCents === null)
      return void (error.textContent = 'Escribe un monto válido, sin separador de miles')
    if (!ctx.set({ ...ctx.get(), limitCents })) return void (error.textContent = SAVE_ERROR)
    ctx.refresh()
  }
  return h('div', { class: 'stack' }, h('h2', {}, 'Tope mensual'),
    h('label', {}, 'Máximo a gastar en soles (opcional)', input),
    h('button', { testid: 'guardar-tope', click: save }, 'Guardar tope'), error)
}

function rateSection(ctx: Ctx): HTMLElement {
  const input = h('input', { testid: 'tipo-cambio', inputmode: 'decimal', placeholder: '3.75',
    value: ctx.get().usdRate?.toString() ?? '' })
  const error = h('p', { testid: 'error-cambio', class: 'error', role: 'alert' })
  const save = () => {
    const raw = input.value.trim().replace(',', '.')
    const rate = raw === '' ? null : /^\d+(\.\d{1,4})?$/.test(raw) && Number(raw) > 0 ? Number(raw) : undefined
    if (rate === undefined) return void (error.textContent = 'Escribe un número, por ejemplo 3.75')
    if (!ctx.set({ ...ctx.get(), usdRate: rate })) return void (error.textContent = SAVE_ERROR)
    ctx.refresh()
  }
  return h('div', { class: 'stack' }, h('h2', {}, 'Tipo de cambio'),
    h('label', {}, 'Soles por 1 dólar', input),
    h('button', { testid: 'guardar-cambio', click: save }, 'Guardar tipo de cambio'), error)
}

function paydaySection(ctx: Ctx): HTMLElement {
  const paydays = [...ctx.get().paydays].reverse()
  const error = h('p', { testid: 'error-pago', class: 'error', role: 'alert' })

  /** Quita `remove` y añade `add` (cualquiera puede faltar). */
  const change = (remove: ISODate | null, add: ISODate | null) => {
    const data = ctx.get()
    let next = data.paydays.filter((d) => d !== remove)
    try {
      if (add !== null) next = addPayday(next, add, ctx.today())
    } catch (e) {
      return void (error.textContent = (e as Error).message)
    }
    if (next.length === 0) return
    if (!ctx.set({ ...data, paydays: next })) return void (error.textContent = SAVE_ERROR)
    ctx.refresh()
  }

  const rows = paydays.map((day) => {
    const input = h('input', { testid: `pago-${day}`, type: 'date', max: ctx.today(), value: day,
      'aria-label': 'Fecha de pago' })
    input.addEventListener('change', () => { if (input.value) change(day, input.value) })
    return h('div', { class: 'row' }, input,
      h('button', { testid: `borrar-pago-${day}`, disabled: paydays.length === 1,
        click: () => change(day, null) }, 'Borrar'))
  })
  const fresh = h('input', { testid: 'nuevo-pago', type: 'date', max: ctx.today(), 'aria-label': 'Nueva fecha de pago' })
  return h('div', { class: 'stack' }, h('h2', {}, 'Fechas de pago'), ...rows,
    h('div', { class: 'row' }, fresh,
      h('button', { testid: 'agregar-pago', click: () => { if (fresh.value) change(null, fresh.value) } }, 'Añadir')),
    error)
}
