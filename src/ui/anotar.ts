import { saveEntry, type EntryInput } from '../domain/ledger'
import { formatPen, toPenCents } from '../domain/money'
import type { Ctx } from './app'
import { SAVE_ERROR, screenBar } from './common'
import { entryForm } from './form'

export function blankEntry(ctx: Ctx, patch: Partial<EntryInput> = {}): EntryInput {
  const data = ctx.get()
  const known = data.accounts.some((a) => a.id === data.lastAccountId)
  return { kind: 'gasto', amount: '', currency: 'PEN', categoryId: null,
    accountId: known ? data.lastAccountId : data.accounts[0]!.id, toId: null, date: '', note: '', salary: false, ...patch }
}

export function renderAnotar(el: HTMLElement, ctx: Ctx): void {
  const draft = ctx.view.draft ?? blankEntry(ctx)

  const form = entryForm(ctx, { ...draft, date: draft.date || ctx.today() }, (input) => {
    const result = saveEntry(ctx.get(), input, ctx.today())
    if (!result.ok) return result.error
    if (!ctx.set(result.data)) return SAVE_ERROR
    ctx.view.draft = null
    ctx.back()
    ctx.notify(confirmation(result.data, input))
    return null
  }, {
    // Una fecha igual a hoy se guarda vacía para que siga siendo "hoy" mañana.
    onChange: (input) => { ctx.view.draft = { ...input, date: input.date === ctx.today() ? '' : input.date } },
  })

  el.replaceChildren(screenBar('Anotar', () => ctx.back()), form)
}

function confirmation(data: ReturnType<Ctx['get']>, input: EntryInput): string {
  if (input.kind === 'transferencia') return 'Transferencia guardada'
  const added = input.kind === 'gasto' ? data.expenses.at(-1)! : data.incomes.at(-1)!
  const amount = formatPen(toPenCents(added.amountCents, added.currency, added.rate))
  if (input.kind === 'ingreso') return `Guardado: ingreso de ${amount}`
  return `Guardado: ${amount} en ${data.categories.find((c) => c.id === input.categoryId)!.name}`
}
