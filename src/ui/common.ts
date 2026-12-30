import { formatPen } from '../domain/money'
import { daysToPayday, nextPayday } from '../domain/pace'
import { addPayday } from '../domain/periods'
import { limitStatus } from '../domain/summary'
import type { AppData } from '../domain/types'
import { backupDue, backupFileName, parseBackup, serializeBackup } from '../storage/backup'
import type { Ctx } from './app'
import { h } from './dom'
import { shareFile } from './share'

export const SAVE_ERROR = 'No se pudo guardar. Revisa el espacio del teléfono.'

export const SHARE_ERROR = 'No se pudo compartir el archivo. Inténtalo otra vez.'

export const errorBox = () => h('p', { testid: 'error', class: 'error', role: 'alert' })

export function paydayForm(ctx: Ctx, buttonText: string, buttonId: string): HTMLElement {
  const date = h('input', { testid: 'fecha-pago', type: 'date', max: ctx.today(), value: ctx.today() })
  const error = errorBox()
  const save = () => {
    if (!date.value || date.value > ctx.today()) return void (error.textContent = 'Elige una fecha que no sea futura')
    const data = ctx.get()
    if (!ctx.set({ ...data, paydays: addPayday(data.paydays, date.value, ctx.today()) }))
      return void (error.textContent = SAVE_ERROR)
    ctx.refresh()
  }
  return h('div', { class: 'payday' }, date, h('button', { testid: buttonId, click: save }, buttonText), error)
}

function summary(data: AppData): string {
  const count = data.expenses.length
  const last = data.expenses.map((e) => e.date).sort().at(-1)
  return `${count} ${count === 1 ? 'gasto' : 'gastos'}${last ? `, el último del ${shortDate(last)}` : ''}.`
}

/** current devuelve los datos que se perderían; null si no se pueden leer o no hay. */
export function restoreControl(onData: (data: AppData) => boolean, ctx: Pick<Ctx, 'refresh'>,
  current: () => AppData | null = () => null): HTMLElement {
  const error = errorBox()
  const input = h('input', { testid: 'restaurar', type: 'file', accept: '.json,application/json' })
  input.addEventListener('change', () => {
    const file = input.files?.[0]
    if (!file) return
    const reader = new FileReader()
    reader.onload = () => {
      const result = parseBackup(String(reader.result))
      input.value = ''
      if (!result.ok) return void (error.textContent = result.error)
      const now = current()
      const message = ['Se reemplazarán todos los datos de la app por los del respaldo.',
        `Respaldo: ${summary(result.data)}`, now && `Ahora tienes: ${summary(now)}`, '¿Continuar?']
      if (!confirm(message.filter(Boolean).join('\n'))) return
      if (!onData(result.data)) return void (error.textContent = SAVE_ERROR)
      ctx.refresh()
    }
    reader.readAsText(file)
  })
  return h('label', { class: 'restore' }, 'Restaurar un respaldo', input, error)
}

export function backupButton(ctx: Ctx): HTMLElement {
  const error = errorBox()
  const button = h('button', {
    testid: 'respaldar',
    class: 'secondary',
    click: async () => {
      const today = ctx.today()
      const data = { ...ctx.get(), lastBackupAt: today }
      const result = await shareFile(backupFileName(today), serializeBackup(data), 'application/json')
      if (result === 'cancelled') return
      if (result === 'failed') return void (error.textContent = SHARE_ERROR)
      ctx.set({ ...ctx.get(), lastBackupAt: today })
      ctx.refresh()
    },
  }, 'Guardar respaldo')
  return h('div', { class: 'stack' }, button, error)
}

export function backupNotice(ctx: Ctx): HTMLElement | null {
  if (!backupDue(ctx.get(), ctx.today())) return null
  return h('div', { testid: 'aviso-respaldo', class: 'notice' },
    'Hace 14 días o más que no guardas un respaldo.', backupButton(ctx))
}

export function limitLine(totalCents: number, limitCents: number | null): HTMLElement | null {
  const status = limitStatus(totalCents, limitCents)
  if (!status) return null
  const { remainingCents: left, level } = status
  const message = level === 'over'
    ? (left === 0 ? 'Llegaste al tope' : `Te pasaste del tope por ${formatPen(-left)}`)
    : `${level === 'warn' ? 'Cerca del tope: te' : 'Te'} quedan ${formatPen(left)}`
  return h('div', { class: `limit ${level}` },
    bar(totalCents / limitCents!),
    h('p', { testid: 'tope' }, message))
}

/** Cuánto se puede gastar cada día sin pasar el tope antes del siguiente sueldo. */
export function perDayLine(totalCents: number, data: AppData, today: string): HTMLElement | null {
  const days = daysToPayday(data.paydays, today)
  if (days === null || data.limitCents === null || data.limitCents <= totalCents) return null
  const next = nextPayday(data.paydays)!
  const daily = Math.floor((data.limitCents - totalCents) / days)
  return h('p', { testid: 'por-dia', class: 'per-day' },
    h('b', {}, formatPen(daily)), ` por día hasta el ${shortDate(next).slice(0, 5)}`)
}

export function icon(path: string): SVGElement {
  const ns = 'http://www.w3.org/2000/svg'
  const svg = document.createElementNS(ns, 'svg')
  svg.setAttribute('viewBox', '0 0 24 24')
  svg.setAttribute('aria-hidden', 'true')
  const line = document.createElementNS(ns, 'path')
  line.setAttribute('d', path)
  svg.append(line)
  return svg
}

/** Cabecera de las pantallas que se abren encima: cerrar, título y una acción opcional. */
export function screenBar(title: string, close: () => void, action: HTMLElement | null = null): HTMLElement {
  return h('div', { class: 'screen-bar' },
    h('button', { testid: 'cerrar', class: 'close', 'aria-label': 'Cerrar', click: close }, icon('M6 6l12 12M18 6L6 18')),
    h('h1', {}, title),
    action ?? h('span'))
}

/** Barra de proporción (0 a 1); el texto de al lado dice la cifra. */
export function bar(share: number): HTMLElement {
  return h('div', { class: 'bar', 'aria-hidden': 'true' },
    h('i', { style: `width:${Math.min(100, Math.round(share * 100))}%` }))
}

/** Un color fijo por categoría, según su posición. */
export function categoryColor(categories: { id: string }[], id: string): string {
  const hues = [28, 205, 265, 330, 145, 50, 235, 0]
  const index = Math.max(0, categories.findIndex((c) => c.id === id))
  return `--hue:${hues[index % hues.length]}`
}

export const shortDate = (d: string) => `${d.slice(8, 10)}/${d.slice(5, 7)}/${d.slice(0, 4)}`
