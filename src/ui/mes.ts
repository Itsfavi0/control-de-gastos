import type { Ctx } from './app'
import { h } from './dom'
import { expensesIn } from '../domain/expenses'
import { periodFor } from '../domain/periods'

export function renderMes(el: HTMLElement, ctx: Ctx): void {
  const data = ctx.get()
  el.replaceChildren(...expensesIn(data, periodFor(ctx.today(), data.paydays)).map((e) => h('p', {}, e.note)))
}
