import { formatPen } from '../domain/money'
import { daysToPayday, nextPayday } from '../domain/pace'
import { addPayday, inPeriod, listPeriods, type Period } from '../domain/periods'
import { limitStatus } from '../domain/summary'
import type { AppData } from '../domain/types'
import { backupDue, backupFileName, parseBackup, serializeBackup } from '../storage/backup'
import type { Ctx } from './app'
import { h } from './dom'
import { shareFile } from './share'

// Ocultar montos es una preferencia de la pantalla, no parte de los datos.
let concealed = false
export const conceal = (value: boolean) => { concealed = value }
/** Un monto en soles para mostrar; puntos si el usuario ocultó los montos. */
export const money = (cents: number) => (concealed ? '••••••' : formatPen(cents))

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
  const n = (count: number, one: string, many: string) => `${count} ${count === 1 ? one : many}`
  // Lo que no hay no se menciona.
  const some = (count: number, one: string, many: string) => (count ? n(count, one, many) : '')
  const last = data.expenses.map((e) => e.date).sort().at(-1)
  const parts = [
    n(data.expenses.length, 'gasto', 'gastos') + (last ? `, el último del ${shortDate(last)}` : ''),
    some(data.incomes.length, 'ingreso', 'ingresos'),
    some(data.transfers.length, 'transferencia', 'transferencias'),
    some(data.bills.length, 'pago fijo', 'pagos fijos'),
    some(data.accounts.filter((a) => a.openingCents !== null).length, 'cuenta con saldo', 'cuentas con saldo'),
  ]
  return `${parts.filter(Boolean).join(', ')}.`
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
    ? (left === 0 ? 'Llegaste al tope' : `Te pasaste del tope por ${money(-left)}`)
    : `${level === 'warn' ? 'Cerca del tope: te' : 'Te'} quedan ${money(left)}`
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
    h('b', {}, money(daily)), ` por día hasta el ${shortDate(next).slice(0, 5)}`)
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

const CATEGORY_ICONS: Record<string, string> = {
  comida: 'M7 3v18M4 3v5a3 3 0 006 0V3M17 3c-2 1-3 4-3 8h3v10',
  transporte: 'M5 17V6a2 2 0 012-2h10a2 2 0 012 2v11zM5 11h14M8 17v3M16 17v3M8 14h.01M16 14h.01',
  casa: 'M4 11l8-7 8 7v9h-5v-6H9v6H4z',
  salidas: 'M5 4h14l-7 8zM12 12v8M8 20h8',
  salud: 'M12 20s-8-5-8-11a4.5 4.5 0 018-2.5A4.5 4.5 0 0120 9c0 6-8 11-8 11z',
  otros: 'M6 12h.01M12 12h.01M18 12h.01',
}

export const PATHS = {
  eye: 'M3 12s3-6 9-6 9 6 9 6-3 6-9 6-9-6-9-6zM12 14.5a2.5 2.5 0 100-5 2.5 2.5 0 000 5z',
  eyeOff: 'M3 3l18 18M10.6 6.1A10 10 0 0112 6c6 0 9 6 9 6a15 15 0 01-2.5 3.2M6.5 7.6C4.2 9.2 3 12 3 12s3 6 9 6a9 9 0 003.4-.7',
  pie: 'M12 3a9 9 0 109 9h-9zM15 3.5A9 9 0 0120.5 9H15z',
  wallet: 'M4 7a2 2 0 012-2h11v3M4 7v10a2 2 0 002 2h14V8H6a2 2 0 01-2-1zM16 13.5h.01',
  income: 'M12 4v12M7 11l5 5 5-5M5 20h14',
  transfer: 'M4 9h15l-4-4M20 15H5l4 4',
  bank: 'M4 10l8-6 8 6M6 10v8M10 10v8M14 10v8M18 10v8M4 20h16',
  card: 'M3 7a2 2 0 012-2h14a2 2 0 012 2v10a2 2 0 01-2 2H5a2 2 0 01-2-2zM3 10h18M7 15h4',
  cash: 'M3 7h18v10H3zM12 14.5a2.5 2.5 0 100-5 2.5 2.5 0 000 5zM6 10v4M18 10v4',
}

export const roundBadge = (path: string, hue: number): HTMLElement =>
  h('span', { class: 'badge', 'aria-hidden': 'true', style: `--hue:${hue}` }, icon(path))

/** Círculo de color con el icono de la categoría; las creadas por el usuario usan su inicial. */
export function categoryBadge(categories: { id: string; name: string }[], id: string): HTMLElement {
  const path = CATEGORY_ICONS[id]
  const name = categories.find((c) => c.id === id)?.name ?? '?'
  return h('span', { class: 'badge', 'aria-hidden': 'true', style: categoryColor(categories, id) },
    path ? icon(path) : h('i', { 'data-initial': name.charAt(0).toUpperCase() }))
}

const MONTHS = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'set', 'oct', 'nov', 'dic']
export const monthName = (month: string) => MONTHS[Number(month.slice(5, 7)) - 1]!
export const dayMonth = (d: string) => `${Number(d.slice(8, 10))} ${MONTHS[Number(d.slice(5, 7)) - 1]}`

export function periodName(p: Period): string {
  if (p.start === null) return 'Antes del primer sueldo'
  return p.end ? `${dayMonth(p.start)} – ${dayMonth(p.end)}` : `Desde ${dayMonth(p.start)}`
}

/** El de "antes del primer sueldo" solo aparece si tiene gastos. */
export function shownPeriods(data: AppData): Period[] {
  return listPeriods(data.paydays).filter((p) =>
    p.start !== null || [...data.expenses, ...data.incomes, ...data.transfers].some((m) => inPeriod(m.date, p)))
}

export function periodStepper(periods: Period[], index: number, go: (to: number) => void): HTMLElement {
  const step = (testid: string, label: string, name: string, to: number) => h('button',
    { testid, class: 'round', 'aria-label': name, disabled: to < 0 || to >= periods.length, click: () => go(to) }, label)
  return h('div', { class: 'period' },
    step('periodo-anterior', '‹', 'Periodo anterior', index + 1),
    h('span', { testid: 'periodo' }, periodName(periods[index]!)),
    step('periodo-siguiente', '›', 'Periodo siguiente', index - 1))
}

/** Cabecera de las pantallas que se abren encima: cerrar, título y una acción opcional. */
export function screenBar(title: string | HTMLElement, close: () => void, action: HTMLElement | null = null): HTMLElement {
  return h('div', { class: 'screen-bar' },
    h('button', { testid: 'cerrar', class: 'close', 'aria-label': 'Cerrar', click: close }, icon('M6 6l12 12M18 6L6 18')),
    typeof title === 'string' ? h('h1', {}, title) : title,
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
