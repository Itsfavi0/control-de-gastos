/** Fecha local como YYYY-MM-DD. Se compara como texto. */
export type ISODate = string

const pad = (n: number) => String(n).padStart(2, '0')
const toUtc = (d: ISODate) => Date.parse(`${d}T00:00:00Z`)
const DAY = 86_400_000

export function todayLocal(now: Date = new Date()): ISODate {
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`
}

export function addDays(d: ISODate, n: number): ISODate {
  const r = new Date(toUtc(d) + n * DAY)
  return `${r.getUTCFullYear()}-${pad(r.getUTCMonth() + 1)}-${pad(r.getUTCDate())}`
}

export function daysBetween(a: ISODate, b: ISODate): number {
  return Math.round((toUtc(b) - toUtc(a)) / DAY)
}
