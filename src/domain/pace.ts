import { addDays, daysBetween, type ISODate } from './dates'
import { totalPenCents } from './expenses'
import { inPeriod, listPeriods } from './periods'
import type { Expense } from './types'

/** El sueldo llega como tarde el 22. */
const LATEST_PAY_DAY = 22

/** El día en que, a más tardar, debería llegar el siguiente sueldo. */
export function nextPayday(paydays: ISODate[]): ISODate | null {
  const last = [...paydays].sort().at(-1)
  if (!last) return null
  const [year, month] = last.split('-').map(Number) as [number, number]
  const [y, m] = month === 12 ? [year + 1, 1] : [year, month + 1]
  return `${y}-${String(m).padStart(2, '0')}-${LATEST_PAY_DAY}`
}

/** Días que hay que cubrir, contando hoy; null si ya no se puede estimar. */
export function daysToPayday(paydays: ISODate[], today: ISODate): number | null {
  const next = nextPayday(paydays)
  return next && today < next ? daysBetween(today, next) : null
}

/**
 * Lo gastado en el periodo `index` menos lo del anterior. El periodo abierto se compara
 * solo contra los mismos primeros días; null si no hay un periodo anterior completo con gastos.
 */
export function versusPrevious(expenses: Expense[], paydays: ISODate[], index: number, today: ISODate):
  { diffCents: number; sameDays: boolean } | null {
  const periods = listPeriods(paydays)
  const period = periods[index]
  const previous = periods[index + 1]
  if (!period?.start || !previous?.start) return null
  const sameDays = period.end === null
  const until = sameDays ? addDays(previous.start, daysBetween(period.start, today)) : previous.end!
  const before = expenses.filter((e) => inPeriod(e.date, previous))
  if (before.length === 0) return null
  return {
    diffCents: totalPenCents(expenses.filter((e) => inPeriod(e.date, period)))
      - totalPenCents(before.filter((e) => e.date <= until)),
    sameDays,
  }
}
