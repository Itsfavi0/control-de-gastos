import { expect, test } from 'vitest'
import { defaultData, isAppData } from '../src/domain/types'
import { loadData, saveData } from '../src/storage/store'
import { fullStorage, mem } from './helpers'

test('vacío → datos por defecto', () => {
  const r = loadData(mem())
  expect(r.ok && r.data.categories.map((c) => c.name))
    .toEqual(['Comida', 'Transporte', 'Casa', 'Salidas', 'Salud', 'Otros'])
})
test('ida y vuelta', () => {
  const s = mem()
  const d = { ...defaultData(), usdRate: 3.75 }
  expect(saveData(s, d)).toBe(true)
  expect(loadData(s)).toEqual({ ok: true, data: d })
})
test('corrupto no se sobrescribe', () => {
  const s = mem({ 'control-gastos': '{roto' })
  expect(loadData(s)).toEqual({ ok: false, raw: '{roto' })
  expect(s.getItem('control-gastos')).toBe('{roto')
})
test('si no se puede escribir devuelve false', () =>
  expect(saveData(fullStorage(), defaultData())).toBe(false))
test('un gasto con campos mal formados no pasa la validación', () => {
  const good = { id: 'a', amountCents: 100, currency: 'PEN', rate: null, categoryId: 'comida',
    method: 'efectivo', date: '2026-12-29', note: '', createdAt: '2026-12-29' }
  expect(isAppData({ ...defaultData(), expenses: [good] })).toBe(true)
  for (const patch of [{ amountCents: '100' }, { amountCents: -1 }, { currency: 'EUR' }, { date: 'ayer' },
    { currency: 'USD', rate: null }, { method: 'cheque' }])
    expect(isAppData({ ...defaultData(), expenses: [{ ...good, ...patch }] })).toBe(false)
})
