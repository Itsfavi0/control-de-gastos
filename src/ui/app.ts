import type { ISODate } from '../domain/dates'
import type { ExpenseInput } from '../domain/expenses'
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
  /** Muestra una confirmación breve. */
  notify(message: string): void
  /** Lo que sobrevive a un redibujado: el gasto a medio anotar y el periodo que se mira. */
  view: { draft: ExpenseInput | null; period: number; editing: boolean }
}

const TABS = [
  { id: 'anotar', name: 'Anotar', icon: 'M12 5v14M5 12h14', render: renderAnotar },
  { id: 'mes', name: 'Mes', icon: 'M5 20v-7M12 20V5M19 20v-10', render: renderMes },
  { id: 'ajustes', name: 'Ajustes', icon: 'M4 7h10M18 7h2M4 17h2M10 17h10M16 5v4M8 15v4', render: renderAjustes },
]

export function startApp(root: HTMLElement, storage: Storage, today: () => ISODate): void {
  const loaded = loadData(storage)
  if (!loaded.ok) return renderRecovery(root, storage, loaded.raw, today)

  let data = loaded.data
  let tab = TABS[0]!
  let renderedOn = today()
  const toast = h('div', { testid: 'aviso', class: 'toast', role: 'status' })
  let toastTimer: ReturnType<typeof setTimeout> | undefined
  const ctx: Ctx = {
    view: { draft: null, period: 0, editing: false },
    notify(message) {
      toast.textContent = message
      clearTimeout(toastTimer)
      toastTimer = setTimeout(() => { toast.textContent = '' }, 3000)
    },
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
    ctx.view.editing = false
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
      click: () => {
        tab = t
        ctx.view.period = 0
        refresh()
        window.scrollTo(0, 0)
      },
    }, icon(t.icon), t.name)))
    root.replaceChildren(view, nav, toast)
    tab.render(view, ctx)
  }

  followKeyboard()

  // Si la app quedó abierta de un día para otro, la fecha por defecto se renueva.
  document.addEventListener('visibilitychange', () => {
    if (!document.hidden && !ctx.view.editing && today() !== renderedOn) refresh()
  })
  refresh()
}

/** iOS no encoge la página al abrir el teclado: la barra de Guardar tiene que subir sola. */
function followKeyboard(): void {
  const viewport = window.visualViewport
  if (!viewport) return
  const page = document.documentElement
  const update = () => {
    const hidden = (viewport.scale ?? 1) > 1.01 ? 0
      : Math.max(0, Math.round(window.innerHeight - viewport.height - viewport.offsetTop))
    page.style.setProperty('--keyboard', `${hidden}px`)
    // Las barras del navegador también cambian la altura, pero mucho menos que un teclado.
    page.classList.toggle('typing', hidden > 120)
  }
  viewport.addEventListener('resize', update)
  viewport.addEventListener('scroll', update)
  update()
}

function icon(path: string): SVGElement {
  const ns = 'http://www.w3.org/2000/svg'
  const svg = document.createElementNS(ns, 'svg')
  svg.setAttribute('viewBox', '0 0 24 24')
  svg.setAttribute('aria-hidden', 'true')
  const line = document.createElementNS(ns, 'path')
  line.setAttribute('d', path)
  svg.append(line)
  return svg
}

function renderRecovery(root: HTMLElement, storage: Storage, raw: string, today: () => ISODate): void {
  root.replaceChildren(
    h('h1', {}, 'No se pueden leer tus datos'),
    h('p', {}, 'No se ha borrado nada. Descarga una copia antes de restaurar un respaldo.'),
    h('button', { click: () => void shareFile(`datos-sin-leer-${today()}.txt`, raw, 'text/plain') },
      'Descargar copia'),
    restoreControl((restored) => saveData(storage, restored), { refresh: () => startApp(root, storage, today) }))
}
