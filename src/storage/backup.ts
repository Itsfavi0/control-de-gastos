import { daysBetween } from '../domain/dates'
import type { Result } from '../domain/expenses'
import { isAppData, type AppData, type ISODate } from '../domain/types'

const BACKUP_EVERY_DAYS = 14

export const backupFileName = (today: ISODate) => `respaldo-gastos-${today}.json`

export const serializeBackup = (data: AppData) => JSON.stringify(data)

export function parseBackup(text: string): Result {
  try {
    const parsed: unknown = JSON.parse(text)
    if (isAppData(parsed)) return { ok: true, data: parsed }
  } catch {
    // no es JSON
  }
  return { ok: false, error: 'Este archivo no es un respaldo válido' }
}

export function backupDue(data: AppData, today: ISODate): boolean {
  if (data.expenses.length === 0) return false
  const since = data.lastBackupAt ?? data.expenses.map((e) => e.createdAt).sort()[0]!
  return daysBetween(since, today) >= BACKUP_EVERY_DAYS
}
