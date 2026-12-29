import { startApp } from '../src/ui/app'
import { defaultData, type AppData } from '../src/domain/types'
import { loadData } from '../src/storage/store'
import { mem } from './helpers'

export const HOY = '2026-12-29'

export function open(data: Partial<AppData> | null = {}, storage?: Storage) {
  window.scrollTo = () => {}
  const init = data === null ? undefined : JSON.stringify({ ...defaultData(), paydays: ['2026-12-21'], ...data })
  const s = storage ?? mem(init ? { 'control-gastos': init } : {})
  document.body.innerHTML = '<main id="app"></main>'
  startApp(document.getElementById('app')!, s, () => HOY)
  return s
}

export const $ = <T extends HTMLElement = HTMLInputElement>(id: string) =>
  document.querySelector<T>(`[data-testid="${id}"]`)!
export const type = (id: string, value: string) => { $(id).value = value }
export const click = (id: string) => $(id).click()
export const text = (id: string) => $(id)?.textContent ?? ''
export const change = (id: string, value: string) => {
  type(id, value)
  $(id).dispatchEvent(new Event('change'))
}
export const stored = (s: Storage) => {
  const r = loadData(s)
  if (!r.ok) throw new Error('datos corruptos')
  return r.data
}
export const expense = (patch = {}) => ({ id: 'a', amountCents: 1800, currency: 'PEN' as const, rate: null,
  categoryId: 'comida', method: 'qr' as const, date: HOY, note: '', createdAt: HOY, ...patch })
