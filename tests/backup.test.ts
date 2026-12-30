import { expect, test } from 'vitest'
import { defaultData, type AppData } from '../src/domain/types'
import { backupDue, backupFileName, parseBackup, serializeBackup } from '../src/storage/backup'

const d: AppData = { ...defaultData(), paydays: ['2026-12-21'], expenses: [{ id: 'a', amountCents: 100,
  currency: 'PEN', rate: null, categoryId: 'comida', accountId: 'debito', date: '2026-12-01', note: '', createdAt: '2026-12-01' }] }

test('nombre', () => expect(backupFileName('2026-12-29')).toBe('respaldo-gastos-2026-12-29.json'))
test('ida y vuelta', () => expect(parseBackup(serializeBackup(d))).toEqual({ ok: true, data: d }))
test('archivo equivocado', () => {
  for (const t of ['hola', '{}', '{"version":99}', '[]'])
    expect(parseBackup(t)).toEqual({ ok: false, error: 'Este archivo no es un respaldo válido' })
})
test('aviso a los 14 días', () => {
  expect(backupDue(defaultData(), '2027-01-30')).toBe(false)
  expect(backupDue({ ...d, lastBackupAt: '2026-12-16' }, '2026-12-29')).toBe(false)
  expect(backupDue({ ...d, lastBackupAt: '2026-12-15' }, '2026-12-29')).toBe(true)
  expect(backupDue(d, '2026-12-14')).toBe(false)
  expect(backupDue(d, '2026-12-15')).toBe(true)
})
