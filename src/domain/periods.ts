import { addDays, type ISODate } from './dates'

/** start null = antes del primer sueldo; end null = periodo abierto. */
export interface Period {
  start: ISODate | null
  end: ISODate | null
}

/** Más reciente primero. */
export function listPeriods(paydays: ISODate[]): Period[] {
  const sorted = [...paydays].sort()
  const periods: Period[] = sorted.map((start, i) => {
    const next = sorted[i + 1]
    return { start, end: next ? addDays(next, -1) : null }
  })
  const first = sorted[0]
  periods.unshift({ start: null, end: first ? addDays(first, -1) : null })
  return periods.reverse()
}

export function inPeriod(date: ISODate, p: Period): boolean {
  return (p.start === null || date >= p.start) && (p.end === null || date <= p.end)
}

export function periodFor(date: ISODate, paydays: ISODate[]): Period {
  return listPeriods(paydays).find((p) => inPeriod(date, p))!
}

export function addPayday(paydays: ISODate[], date: ISODate, today: ISODate): ISODate[] {
  if (date > today) throw new Error('La fecha no puede ser futura')
  return [...new Set([...paydays, date])].sort()
}

const PAY_DAY = 19
const EARLY_MARGIN_DAYS = 5

function lastReminderDate(today: ISODate): ISODate {
  const [year, month, day] = today.split('-').map(Number) as [number, number, number]
  const back = day >= PAY_DAY ? 0 : 1
  const y = month - back < 1 ? year - 1 : year
  const m = month - back < 1 ? 12 : month - back
  return `${y}-${String(m).padStart(2, '0')}-${PAY_DAY}`
}

export function paydayReminderDue(paydays: ISODate[], today: ISODate): boolean {
  const last = [...paydays].sort().at(-1)
  return !!last && last < addDays(lastReminderDate(today), -EARLY_MARGIN_DAYS)
}
