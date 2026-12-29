import type { ISODate } from '../domain/dates'
import type { AppData } from '../domain/types'
import { loadData, saveData } from '../storage/store'
import { renderAjustes } from './ajustes'
import { renderAnotar } from './anotar'
import { paydayForm, restoreControl } from './common'
import { h } from './dom'
import { renderMes } from './mes'
import { shareFile } from './share'

export interface Ctx {
  get(): AppData
  set(next: AppData): boolean
  today(): ISODate
  refresh(): void
}

const TABS = [
  { id: 'anotar', name: 'Anotar', render: renderAnotar },
  { id: 'mes', name: 'Mes', render: renderMes },
  { id: 'ajustes', name: 'Ajustes', render: renderAjustes },
]

export function startApp(root: HTMLElement, storage: Storage, today: () => ISODate): void {
  const loaded = loadData(storage)
  if (!loaded.ok) return renderRecovery(root, storage, loaded.raw, today)

  let data = loaded.data
  let tab = TABS[0]!
  let renderedOn = today()
  const ctx: Ctx = {
    get: () => data,
    set(next) {
      if (!saveData(storage, next)) return false
      data = next
      return true
    },
    today,
    refresh,
  }

  function refresh(): void {
    renderedOn = today()
    if (data.paydays.length === 0) {
      root.replaceChildren(
        h('h1', {}, '¿Cuándo te pagaron por última vez?'),
        h('p', {}, 'Tu mes se cuenta de sueldo a sueldo.'),
        paydayForm(ctx, 'Empezar', 'guardar-pago'),
        restoreControl((restored) => ctx.set(restored), ctx))
      return
    }
    const view = h('section')
    const nav = h('nav', {}, ...TABS.map((t) => h('button', {
      testid: `tab-${t.id}`,
      'aria-current': t === tab ? 'page' : 'false',
      click: () => { tab = t; refresh() },
    }, t.name)))
    root.replaceChildren(view, nav)
    tab.render(view, ctx)
  }

  // Si la app quedó abierta de un día para otro, la fecha por defecto se renueva.
  document.addEventListener('visibilitychange', () => {
    if (!document.hidden && today() !== renderedOn) refresh()
  })
  refresh()
}

function renderRecovery(root: HTMLElement, storage: Storage, raw: string, today: () => ISODate): void {
  root.replaceChildren(
    h('h1', {}, 'No se pueden leer tus datos'),
    h('p', {}, 'No se ha borrado nada. Descarga una copia antes de restaurar un respaldo.'),
    h('button', { click: () => void shareFile(`datos-sin-leer-${today()}.txt`, raw, 'text/plain') },
      'Descargar copia'),
    restoreControl((restored) => saveData(storage, restored), { refresh: () => startApp(root, storage, today) }))
}
