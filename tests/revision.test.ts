// @vitest-environment jsdom
import { afterEach, expect, test, vi } from 'vitest'
import { addBill, deleteEntry, dueBills, payBill, saveEntry, type EntryInput } from '../src/domain/ledger'
import { defaultData, type AppData } from '../src/domain/types'
import { $, click, expense, open, stored, text, type } from './ui'

afterEach(() => vi.unstubAllGlobals())
const HOY = '2026-12-29'
const salary: EntryInput = { kind: 'ingreso', amount: '100', currency: 'PEN', categoryId: null, accountId: 'debito',
  toId: null, date: '2026-12-28', note: '', salary: true }
const ok = (r: { ok: true; data: AppData } | { ok: false; error: string }) => {
  if (!r.ok) throw new Error(r.error)
  return r.data
}

test('restaurar avisa de todo lo que se va a reemplazar', async () => {
  const ask = vi.fn((_m: string) => false)
  vi.stubGlobal('confirm', ask)
  const s = open()
  click('tab-anotar')
  click('tipo-ingreso')
  type('monto', '50')
  click('guardar')
  click('tab-ajustes')
  const content = JSON.stringify({ ...stored(s), incomes: [] })
  Object.defineProperty($('restaurar'), 'files', { value: [new File([content], 'r.json')] })
  $('restaurar').dispatchEvent(new Event('change'))
  await vi.waitFor(() => expect(ask).toHaveBeenCalled())
  expect(ask.mock.calls[0]![0]).toContain('Ahora tienes: 0 gastos, 1 ingreso')
})
test('sin saldos escritos no se muestra un saldo negativo inventado', () => {
  open({ expenses: [expense({ amountCents: 500000 })] })
  expect(text('total')).toBe('S/ —')
  click('poner-saldos')
  click('tarjeta-debito')
  type('saldo-debito', '900')
  click('guardar-saldo-debito')
  click('tab-inicio')
  expect(text('total')).toBe('S/ 900.00')
})
test('corregir o borrar un sueldo corrige su periodo', () => {
  let data: AppData = { ...defaultData(), paydays: ['2026-11-20'] }
  data = ok(saveEntry(data, salary, HOY))
  const id = data.incomes[0]!.id
  data = ok(saveEntry(data, { ...salary, date: '2026-12-27' }, HOY, id))
  expect(data.paydays).toEqual(['2026-11-20', '2026-12-27'])
  expect(ok(saveEntry(data, { ...salary, date: '2026-12-27', salary: false }, HOY, id)).paydays).toEqual(['2026-11-20'])
  expect(deleteEntry(data, 'ingreso', id).paydays).toEqual(['2026-11-20'])
})
test('un pago sin hacer no se olvida al cambiar de mes', () => {
  let data = ok(addBill(defaultData(), { name: 'Luz', amount: '50', day: '28', categoryId: 'casa',
    accountId: 'debito' }, HOY))
  expect(dueBills(data, '2027-01-01')).toHaveLength(1)
  data = ok(payBill(data, data.bills[0]!.id, '2027-01-01'))
  expect(data.bills[0]!.lastPaid).toBe('2026-12')
  expect(dueBills(data, '2027-01-27')).toHaveLength(0)
  expect(dueBills(data, '2027-01-28')).toHaveLength(1)
})
test('borrar el gasto de un pago lo devuelve a pendiente', () => {
  let data = ok(addBill(defaultData(), { name: 'Luz', amount: '50', day: '5', categoryId: 'casa',
    accountId: 'debito' }, HOY))
  data = ok(payBill(data, data.bills[0]!.id, HOY))
  expect(dueBills(data, HOY)).toHaveLength(0)
  expect(dueBills(deleteEntry(data, 'gasto', data.expenses[0]!.id), HOY)).toHaveLength(1)
})
test('con los montos ocultos, ni el aviso ni Ajustes enseñan cifras', () => {
  open({ limitCents: 150000 })
  click('ocultar-montos')
  click('tab-anotar')
  type('monto', '12')
  click('categoria-comida')
  click('guardar')
  expect(text('aviso')).not.toMatch(/\d\.\d\d/)
  click('tab-ajustes')
  expect(document.querySelector('[data-testid="grupo-tope"] summary')!.textContent).not.toMatch(/\d\.\d\d/)
})
