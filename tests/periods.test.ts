import { expect, test } from 'vitest'
import { addPayday, inPeriod, listPeriods, paydayReminderDue, periodFor } from '../src/domain/periods'

const p = ['2026-11-20', '2026-12-21']

test('periodos', () => {
  expect(periodFor('2026-12-20', p)).toEqual({ start: '2026-11-20', end: '2026-12-20' })
  expect(periodFor('2026-12-21', p)).toEqual({ start: '2026-12-21', end: null })
  expect(periodFor('2026-11-01', p)).toEqual({ start: null, end: '2026-11-19' })
  expect(listPeriods(p)).toHaveLength(3)
  expect(listPeriods(p)[0]).toEqual({ start: '2026-12-21', end: null })
  expect(inPeriod('2026-12-20', { start: '2026-11-20', end: '2026-12-20' })).toBe(true)
})
test('marcar tarde con fecha pasada reparte bien los gastos', () => {
  const q = addPayday(['2026-11-20'], '2026-12-21', '2026-12-27')
  expect(periodFor('2026-12-22', q).start).toBe('2026-12-21')
})
test('addPayday ordena y no duplica', () =>
  expect(addPayday(p, '2026-11-20', '2026-12-29')).toEqual(p))
test('sueldo futuro se rechaza', () =>
  expect(() => addPayday(p, '2027-01-01', '2026-12-29')).toThrow())
test('recordatorio', () => {
  expect(paydayReminderDue(['2026-11-20'], '2026-12-18')).toBe(false)
  expect(paydayReminderDue(['2026-11-20'], '2026-12-19')).toBe(true)
  expect(paydayReminderDue(['2026-11-20'], '2027-01-05')).toBe(true)
  expect(paydayReminderDue(['2026-12-21'], '2026-12-29')).toBe(false)
  expect(paydayReminderDue(['2026-12-17'], '2026-12-19')).toBe(false) // pago adelantado
})
