import { expect, test } from 'vitest'
import { addExpense, deleteExpense, expensesIn, totalPenCents, updateExpense, type ExpenseInput } from '../src/domain/expenses'
import { defaultData, type AppData } from '../src/domain/types'

const HOY = '2026-12-29'
const base: ExpenseInput = { amount: '18', currency: 'PEN', categoryId: 'comida', accountId: 'debito', date: HOY, note: '' }

function ok(r: ReturnType<typeof addExpense>): AppData {
  if (!r.ok) throw new Error(r.error)
  return r.data
}

test.each([
  [{ amount: 'x' }, 'Escribe un monto válido'],
  [{ categoryId: null }, 'Elige una categoría'],
  [{ currency: 'USD' as const }, 'Pon el tipo de cambio en Ajustes'],
  [{ date: '2026-12-30' }, 'La fecha no puede ser futura'],
  [{ date: '' }, 'Elige una fecha'],
])('rechaza %o', (patch, error) =>
  expect(addExpense(defaultData(), { ...base, ...patch }, HOY)).toEqual({ ok: false, error }))

test('agrega, recuerda el medio y no muta la entrada', () => {
  const before = defaultData()
  const after = ok(addExpense(before, base, HOY))
  expect(after.lastAccountId).toBe('debito')
  expect(after.expenses).toHaveLength(1)
  expect(before.expenses).toHaveLength(0)
  expect(before.lastAccountId).toBe('efectivo')
})
test('USD congela el tipo de cambio, también al editar', () => {
  const data = ok(addExpense({ ...defaultData(), usdRate: 3.5 }, { ...base, currency: 'USD', amount: '10' }, HOY))
  expect(totalPenCents(data.expenses)).toBe(3500)
  const later = { ...data, usdRate: 4 }
  expect(totalPenCents(later.expenses)).toBe(3500)
  const edited = ok(updateExpense(later, data.expenses[0]!.id, { ...base, currency: 'USD', amount: '20' }, HOY))
  expect(totalPenCents(edited.expenses)).toBe(7000)
})
test('borrar', () => {
  const data = ok(addExpense(defaultData(), base, HOY))
  expect(deleteExpense(data, data.expenses[0]!.id).expenses).toEqual([])
})
test('expensesIn filtra por periodo y ordena por fecha descendente', () => {
  let data = ok(addExpense(defaultData(), { ...base, date: '2026-12-22' }, HOY))
  data = ok(addExpense(data, { ...base, date: '2026-12-28' }, HOY))
  data = ok(addExpense(data, { ...base, date: '2026-12-01' }, HOY))
  expect(expensesIn(data, { start: '2026-12-21', end: null }).map((e) => e.date)).toEqual(['2026-12-28', '2026-12-22'])
})
