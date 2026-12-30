import type { ISODate } from '../domain/dates'
import type { ExpenseInput } from '../domain/expenses'
import type { AppData } from '../domain/types'
import { loadData, saveData } from '../storage/store'
import { renderAjustes } from './ajustes'
import { renderAnotar } from './anotar'
import { icon, paydayForm, restoreControl } from './common'
import { h } from './dom'
import { renderInicio } from './inicio'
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
  view: { draft: ExpenseInput | null; period: number; editing: boolean; open: string | null }
  go(tab: TabId): void
  /** Cierra la pantalla de anotar y vuelve a donde se estaba. */
  back(): void
}

type TabId = 'inicio' | 'anotar' | 'mes' | 'ajustes'

const SCREENS = { inicio: renderInicio, anotar: renderAnotar, mes: renderMes, ajustes: renderAjustes }

// Ajustes se abre desde el engranaje de Inicio; aquí solo lo que se usa a diario.
const NAV: { id: TabId; name: string; icon: string }[] = [
  { id: 'inicio', name: 'Inicio', icon: 'M4 11l8-7 8 7v9h-5v-6H9v6H4z' },
  { id: 'anotar', name: 'Anotar', icon: 'M12 5v14M5 12h14' },
  { id: 'mes', name: 'Resumen', icon: 'M5 20v-7M12 20V5M19 20v-10' },
]

export function startApp(root: HTMLElement, storage: Storage, today: () => ISODate): void {
  const loaded = loadData(storage)
  if (!loaded.ok) return renderRecovery(root, storage, loaded.raw, today)

  let data = loaded.data
  let tab: TabId = 'inicio'
  let from: TabId = 'inicio'
  let renderedOn = today()
  const toast = h('div', { testid: 'aviso', class: 'toast', role: 'status' })
  let toastTimer: ReturnType<typeof setTimeout> | undefined
  const ctx: Ctx = {
    view: { draft: null, period: 0, editing: false, open: null },
    go(next) {
      if (next === 'anotar' && tab !== 'anotar') from = tab
      else ctx.view.period = 0
      tab = next
      refresh()
      window.scrollTo(0, 0)
    },
    back() {
      tab = from
      refresh()
      window.scrollTo(0, 0)
    },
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
    const nav = h('nav', {}, ...NAV.map((t) => h('button', {
      testid: `tab-${t.id}`,
      class: t.id === 'anotar' ? 'add' : '',
      'aria-current': t.id === tab ? 'page' : 'false',
      click: () => ctx.go(t.id),
    }, icon(t.icon), h('span', {}, t.name))))
    root.classList.toggle('entry', tab === 'anotar')
    root.replaceChildren(view, nav, toast)
    SCREENS[tab](view, ctx)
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

function renderRecovery(root: HTMLElement, storage: Storage, raw: string, today: () => ISODate): void {
  root.replaceChildren(
    h('h1', {}, 'No se pueden leer tus datos'),
    h('p', {}, 'No se ha borrado nada. Descarga una copia antes de restaurar un respaldo.'),
    h('button', { click: () => void shareFile(`datos-sin-leer-${today()}.txt`, raw, 'text/plain') },
      'Descargar copia'),
    restoreControl((restored) => saveData(storage, restored), { refresh: () => startApp(root, storage, today) }))
}
