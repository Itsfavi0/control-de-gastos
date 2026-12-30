import { addCategory, renameCategory, setHidden } from '../domain/categories'
import type { Result } from '../domain/expenses'
import { parseAmount } from '../domain/money'
import { addPayday } from '../domain/periods'
import type { ISODate } from '../domain/types'
import { toCsv } from '../storage/csv'
import type { Ctx } from './app'
import { backupButton, backupNotice, restoreControl, SAVE_ERROR, SHARE_ERROR, shortDate, money } from './common'
import { h } from './dom'
import { shareFile } from './share'

export function renderAjustes(el: HTMLElement, ctx: Ctx): void {
  const data = ctx.get()
  const visible = data.categories.filter((c) => !c.hidden).length
  el.replaceChildren(...[
    h('h1', {}, 'Ajustes'),
    backupNotice(ctx),
    group(ctx, 'tope', 'Tope mensual', data.limitCents === null ? 'Sin tope' : money(data.limitCents),
      limitSection(ctx)),
    group(ctx, 'cambio', 'Tipo de cambio', data.usdRate === null ? 'Sin definir' : `S/ ${data.usdRate}`,
      rateSection(ctx)),
    group(ctx, 'pagos', 'Fechas de sueldo', shortDate([...data.paydays].sort().at(-1)!), paydaySection(ctx)),
    group(ctx, 'categorias', 'Categorías', String(visible), categorySection(ctx)),
    group(ctx, 'respaldo', 'Respaldo', data.lastBackupAt ? shortDate(data.lastBackupAt) : 'Nunca',
      h('div', { class: 'stack' },
        backupButton(ctx),
        csvExport(ctx),
        restoreControl((restored) => {
          if (!ctx.set(restored)) return false
          ctx.view.draft = null
          return true
        }, ctx, ctx.get))),
  ].filter((n) => n !== null))
}

/** Una fila que dice el valor actual y, al tocarla, muestra cómo cambiarlo. */
function group(ctx: Ctx, id: string, title: string, value: string, body: HTMLElement): HTMLElement {
  const details = h('details', { testid: `grupo-${id}`, class: 'group' },
    h('summary', {}, h('span', {}, title), h('small', {}, value)),
    body)
  details.open = ctx.view.open === id
  details.addEventListener('toggle', () => {
    if (details.open) ctx.view.open = id
    else if (ctx.view.open === id) ctx.view.open = null
  })
  return details
}

function csvExport(ctx: Ctx): HTMLElement {
  const error = h('p', { class: 'error', role: 'alert' })
  const run = async () => {
    const result = await shareFile(`gastos-${ctx.today()}.csv`, toCsv(ctx.get()), 'text/csv')
    error.textContent = result === 'failed' ? SHARE_ERROR : ''
  }
  return h('div', { class: 'stack' }, h('button', { click: () => void run() }, 'Exportar a CSV'), error)
}

function limitSection(ctx: Ctx): HTMLElement {
  const limit = ctx.get().limitCents
  const input = h('input', { testid: 'tope-monto', inputmode: 'decimal', placeholder: 'Sin tope',
    value: limit === null || ctx.view.concealed ? '' : (limit / 100).toFixed(2) })
  const error = h('p', { class: 'error', role: 'alert' })
  const save = () => {
    // Con los montos ocultos el campo sale vacío: eso no significa quitar el tope.
    if (ctx.view.concealed && !input.value.trim()) return
    const limitCents = input.value.trim() === '' ? null : parseAmount(input.value)
    if (input.value.trim() !== '' && limitCents === null)
      return void (error.textContent = 'Escribe un monto válido, sin separador de miles')
    if (!ctx.set({ ...ctx.get(), limitCents })) return void (error.textContent = SAVE_ERROR)
    ctx.refresh()
    ctx.notify('Tope guardado')
  }
  return h('div', { class: 'stack' },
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
    ctx.notify('Tipo de cambio guardado')
  }
  return h('div', { class: 'stack' },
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
    if (add !== null && next.includes(add)) return void (error.textContent = 'Ya tienes un pago en esa fecha')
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
    // Se guarda con un botón: el selector de iOS avisa cambios mientras aún se está eligiendo.
    return h('div', { class: 'row' }, input,
      h('button', { testid: `guardar-pago-${day}`,
        click: () => { if (input.value && input.value !== day) change(day, input.value) } }, 'Guardar'),
      h('button', { testid: `borrar-pago-${day}`, disabled: paydays.length === 1,
        click: () => change(day, null) }, 'Borrar'))
  })
  const fresh = h('input', { testid: 'nuevo-pago', type: 'date', max: ctx.today(), 'aria-label': 'Nueva fecha de pago' })
  return h('div', { class: 'stack' }, ...rows,
    h('div', { class: 'row' }, fresh,
      h('button', { testid: 'agregar-pago', click: () => { if (fresh.value) change(null, fresh.value) } }, 'Añadir')),
    error)
}

function categorySection(ctx: Ctx): HTMLElement {
  const error = h('p', { class: 'error', role: 'alert' })
  const apply = (result: Result) => {
    if (!result.ok) return void (error.textContent = result.error)
    if (!ctx.set(result.data)) return void (error.textContent = SAVE_ERROR)
    ctx.refresh()
  }
  const rows = ctx.get().categories.map((c) => {
    const name = h('input', { testid: `nombre-${c.id}`, value: c.name, 'aria-label': 'Nombre de la categoría' })
    // Sin redibujar: el cambio llega al tocar otra cosa, y redibujar se tragaría ese toque.
    name.addEventListener('change', () => {
      const result = renameCategory(ctx.get(), c.id, name.value)
      if (!result.ok) return void (error.textContent = result.error)
      error.textContent = ctx.set(result.data) ? '' : SAVE_ERROR
    })
    return h('div', { class: 'row' }, name,
      h('button', { testid: `ocultar-${c.id}`, click: () => apply(setHidden(ctx.get(), c.id, !c.hidden)) },
        c.hidden ? 'Mostrar' : 'Ocultar'))
  })
  const fresh = h('input', { testid: 'nueva-categoria', placeholder: 'Nueva categoría' })
  return h('div', { class: 'stack' }, ...rows,
    h('div', { class: 'row' }, fresh,
      h('button', { testid: 'agregar-categoria', click: () => apply(addCategory(ctx.get(), fresh.value)) }, 'Añadir')),
    error)
}
