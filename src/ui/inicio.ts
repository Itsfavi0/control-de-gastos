import { balanceCents, dueBills, totalBalance } from '../domain/ledger'
import { paydayReminderDue } from '../domain/periods'
import { blankEntry } from './anotar'
import type { Ctx } from './app'
import { backupNotice, icon, money, PATHS, periodName, shownPeriods } from './common'
import { h } from './dom'
import { movementRow, movementsIn, sumOf } from './list'

/** Cuántos movimientos se ven en Inicio antes de mandar al historial. */
const RECENT = 8

export function renderInicio(el: HTMLElement, ctx: Ctx): void {
  const data = ctx.get()
  const periods = shownPeriods(data)
  const index = Math.min(ctx.view.period, periods.length - 1)
  const only = data.accounts.some((a) => a.id === ctx.view.account) ? ctx.view.account : null
  const list = movementsIn(data, periods[index]!).filter((m) => !only || m.accounts.includes(only))
  const due = dueBills(data, ctx.today())
  const account = data.accounts.find((a) => a.id === only)
  const balance = !account ? totalBalance(data)
    : account.openingCents === null ? null : balanceCents(data, account.id)

  const quick = (testid: string, name: string, path: string, click: () => void) =>
    h('button', { testid, class: 'round', 'aria-label': name, click }, icon(path))

  const periodSelect = h('select', { testid: 'filtro-periodo', 'aria-label': 'Periodo' },
    ...periods.map((p, i) => h('option', { value: String(i) }, periodName(p))))
  periodSelect.value = String(index)
  periodSelect.addEventListener('change', () => { ctx.view.period = Number(periodSelect.value); ctx.refresh() })

  const accountSelect = h('select', { testid: 'filtro-cuenta', 'aria-label': 'Cuenta' },
    h('option', { value: '' }, 'Todas las cuentas'),
    ...data.accounts.map((a) => h('option', { value: a.id }, a.name)))
  accountSelect.value = only ?? ''
  accountSelect.addEventListener('change', () => { ctx.view.account = accountSelect.value || null; ctx.refresh() })

  el.replaceChildren(...[
    h('header', { class: 'hero' },
      h('div', { class: 'hero-label' },
        h('span', {}, only ? 'Saldo de la cuenta' : 'Saldo total'),
        h('button', { testid: 'ocultar-montos', class: 'eye', 'aria-pressed': String(ctx.view.concealed),
          'aria-label': ctx.view.concealed ? 'Mostrar montos' : 'Ocultar montos', click: () => ctx.toggleConcealed() },
          icon(ctx.view.concealed ? PATHS.eyeOff : PATHS.eye))),
      h('strong', { testid: 'total', class: 'total' }, balance === null ? 'S/ —' : money(balance)),
      h('div', { class: 'quick' },
        quick('tab-cuentas', 'Cuentas', PATHS.wallet, () => ctx.go('cuentas')),
        quick('tab-mes', 'Resumen', PATHS.pie, () => ctx.go('mes')))),
    h('div', { class: 'pills' },
      h('p', { testid: 'gastado', class: 'pill' }, `- ${money(sumOf(list, 'gasto'))}`),
      h('p', { testid: 'ingresado', class: 'pill' }, `+ ${money(sumOf(list, 'ingreso'))}`)),
    h('div', { class: 'selectors' }, periodSelect, accountSelect),
    data.accounts.some((a) => a.openingCents === null)
      ? h('button', { testid: 'poner-saldos', class: 'notice', click: () => ctx.go('cuentas') },
        'Escribe cuánto tienes en cada cuenta para ver tu saldo real.')
      : null,
    due.length
      ? h('button', { testid: 'pagos-vencidos', class: 'notice', click: () => ctx.go('pagos') },
        due.length === 1 ? `Toca pagar: ${due[0]!.name}` : `Tienes ${due.length} pagos por hacer`)
      : null,
    paydayReminderDue(data.paydays, ctx.today())
      ? h('button', { testid: 'ya-me-pagaron', class: 'notice', click: () => {
        ctx.view.draft = blankEntry(ctx, { kind: 'ingreso', salary: true })
        ctx.go('anotar')
      } }, '¿Ya te pagaron? Anota tu sueldo.')
      : null,
    backupNotice(ctx),
    list.length ? h('div', { class: 'section-head' },
      h('h2', {}, 'Movimientos recientes'),
      h('button', { testid: 'ver-todo', class: 'link', click: () => ctx.go('historial') }, 'Ver todo')) : null,
    ...list.slice(0, RECENT).map((m) => movementRow(el, ctx, m, true)),
    list.length ? null : h('p', { class: 'empty' }, 'No hay movimientos aquí. Toca + para anotar uno.'),
  ].filter((n) => n !== null))
}
