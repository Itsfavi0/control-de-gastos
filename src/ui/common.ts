import { formatPen } from '../domain/money'
import { addPayday } from '../domain/periods'
import { limitStatus } from '../domain/summary'
import type { AppData } from '../domain/types'
import { backupDue, backupFileName, parseBackup, serializeBackup } from '../storage/backup'
import type { Ctx } from './app'
import { h } from './dom'
import { shareFile } from './share'

export const SAVE_ERROR = 'No se pudo guardar. Revisa el espacio del teléfono.'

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

export function restoreControl(onData: (data: AppData) => boolean, ctx: Pick<Ctx, 'refresh'>): HTMLElement {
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
      if (!confirm('Se reemplazarán todos los datos de la app por los del respaldo. ¿Continuar?')) return
      if (!onData(result.data)) return void (error.textContent = SAVE_ERROR)
      ctx.refresh()
    }
    reader.readAsText(file)
  })
  return h('label', { class: 'restore' }, 'Restaurar un respaldo', input, error)
}

export function backupButton(ctx: Ctx): HTMLElement {
  return h('button', {
    testid: 'respaldar',
    class: 'secondary',
    click: async () => {
      const today = ctx.today()
      const data = { ...ctx.get(), lastBackupAt: today }
      const result = await shareFile(backupFileName(today), serializeBackup(data), 'application/json')
      if (result === 'cancelled') return
      ctx.set({ ...ctx.get(), lastBackupAt: today })
      ctx.refresh()
    },
  }, 'Guardar respaldo')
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
  return h('p', { testid: 'tope', class: level }, message)
}
