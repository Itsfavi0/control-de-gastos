import { toPenCents } from '../domain/money'
import { METHODS, type AppData } from '../domain/types'

/** Comilla delante de = + - @ para que Excel no lo ejecute como fórmula. */
function cell(value: string): string {
  const safe = /^[=+\-@\t\r]/.test(value) ? `'${value}` : value
  return /[",\r\n]/.test(safe) ? `"${safe.replace(/"/g, '""')}"` : safe
}

const money = (cents: number) => (cents / 100).toFixed(2)

export function toCsv(data: AppData): string {
  const header = 'fecha,monto,moneda,tipo_cambio,monto_soles,categoria,medio_pago,nota'
  const rows = [...data.expenses].sort((a, b) => a.date.localeCompare(b.date)).map((e) => [
    e.date,
    money(e.amountCents),
    e.currency,
    e.rate?.toString() ?? '',
    money(toPenCents(e.amountCents, e.currency, e.rate)),
    cell(data.categories.find((c) => c.id === e.categoryId)?.name ?? 'Sin categoría'),
    METHODS.find((m) => m.id === e.method)!.name,
    cell(e.note),
  ].join(','))
  return `\uFEFF${[header, ...rows].join('\r\n')}\r\n`
}
