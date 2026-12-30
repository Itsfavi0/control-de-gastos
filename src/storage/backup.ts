import { daysBetween } from '../domain/dates'
import type { Result } from '../domain/expenses'
import { readData } from '../domain/migrate'
import type { AppData, ISODate } from '../domain/types'

const BACKUP_EVERY_DAYS = 14

export const backupFileName = (today: ISODate) => `respaldo-gastos-${today}.json`

export const serializeBackup = (data: AppData) => JSON.stringify(data)

export function parseBackup(text: string): Result {
  try {
    const parsed: unknown = JSON.parse(text)
    const data = readData(parsed)
    if (data) return { ok: true, data }
  } catch {
    // no es JSON
  }
  return { ok: false, error: 'Este archivo no es un respaldo válido' }
}

export function backupDue(data: AppData, today: ISODate): boolean {
  const movements = [...data.expenses, ...data.incomes, ...data.transfers]
  if (movements.length === 0) return false
  const since = data.lastBackupAt ?? movements.map((e) => e.createdAt).sort()[0]!
  return daysBetween(since, today) >= BACKUP_EVERY_DAYS
}
