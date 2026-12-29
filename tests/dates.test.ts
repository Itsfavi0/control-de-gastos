import { expect, test } from 'vitest'
import { addDays, daysBetween, todayLocal } from '../src/domain/dates'

test('las pruebas corren en hora de Lima, no en UTC', () =>
  expect(new Date(2026, 11, 29).getTimezoneOffset()).toBe(300))
test('todayLocal usa la hora local', () =>
  expect(todayLocal(new Date(2026, 11, 29, 23, 30))).toBe('2026-12-29'))
test('aritmética de fechas', () => {
  expect(addDays('2026-12-31', 1)).toBe('2027-01-01')
  expect(daysBetween('2026-12-20', '2027-01-03')).toBe(14)
})
