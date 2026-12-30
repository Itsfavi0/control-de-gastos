import { expect, test } from 'vitest'
import { addBill, balanceCents, deleteEntry, dueBills, payBill, saveEntry, setBalance, skipBill, totalBalance,
  type EntryInput } from '../src/domain/ledger'
import { readData } from '../src/domain/migrate'
import { defaultData, type AppData } from '../src/domain/types'
import { parseBackup } from '../src/storage/backup'
import { loadData, saveData } from '../src/storage/store'
import { mem } from './helpers'

const HOY = '2026-12-29'
const base: EntryInput = { kind: 'gasto', amount: '10', currency: 'PEN', categoryId: 'comida', accountId: 'debito',
  toId: null, date: HOY, note: '', salary: false }
const ok = (r: { ok: true; data: AppData } | { ok: false; error: string }) => {
  if (!r.ok) throw new Error(r.error)
  return r.data
}
const v1 = { version: 1, categories: defaultData().categories, paydays: ['2026-12-21'], usdRate: 3.5,
  limitCents: 5000, lastMethod: 'qr', lastBackupAt: null,
  expenses: ['efectivo', 'debito', 'qr', 'credito'].map((method, i) => ({ id: `e${i}`, amountCents: 100,
    currency: 'PEN', rate: null, categoryId: 'comida', method, date: HOY, note: '', createdAt: HOY })) }

test('los datos anteriores se convierten sin perder nada', () => {
  const data = readData(v1)!
  expect(data.expenses.map((e) => e.accountId)).toEqual(['efectivo', 'debito', 'debito', 'credito'])
  expect(data).toMatchObject({ version: 2, lastAccountId: 'debito', usdRate: 3.5, limitCents: 5000,
    paydays: ['2026-12-21'], incomes: [], transfers: [], bills: [] })
  expect(data.accounts.map((a) => a.openingCents)).toEqual([null, null, null])
  expect(readData({ ...v1, expenses: [{ ...v1.expenses[0], method: 'cheque' }] })).toBeNull()
  expect(readData({ version: 9 })).toBeNull()
})
test('leer no escribe y el primer guardado conserva el original', () => {
  const raw = JSON.stringify(v1)
  const s = mem({ 'control-gastos': raw })
  const loaded = loadData(s)
  expect(s.getItem('control-gastos')).toBe(raw)
  if (!loaded.ok) throw new Error()
  expect(saveData(s, loaded.data)).toBe(true)
  expect(s.getItem('control-gastos-v1')).toBe(raw)
  saveData(s, loaded.data)
  expect(s.getItem('control-gastos-v1')).toBe(raw)
})
test('un respaldo anterior se puede restaurar', () =>
  expect(parseBackup(JSON.stringify(v1)).ok).toBe(true))

test('el saldo escrito es el de hoy: lo ya anotado no se descuenta otra vez', () => {
  let data = readData(v1)!
  data = ok(setBalance(data, 'debito', 100000))
  expect(balanceCents(data, 'debito')).toBe(100000)
  data = ok(saveEntry(data, base, HOY))
  expect(balanceCents(data, 'debito')).toBe(99000)
})
test('ingresos, gastos y pagar la tarjeta', () => {
  let data = ok(setBalance(defaultData(), 'debito', 50000))
  data = ok(setBalance(data, 'credito', -20000))
  data = ok(setBalance(data, 'efectivo', 0))
  expect(totalBalance(data)).toBe(30000)
  data = ok(saveEntry(data, { ...base, kind: 'ingreso', amount: '1000', salary: true }, HOY))
  expect(data.paydays).toEqual([HOY])
  data = ok(saveEntry(data, { ...base, kind: 'transferencia', amount: '200', toId: 'credito' }, HOY))
  expect(balanceCents(data, 'credito')).toBe(0)
  expect(balanceCents(data, 'debito')).toBe(130000)
  expect(totalBalance(data)).toBe(130000)
  data = deleteEntry(data, 'ingreso', data.incomes[0]!.id)
  expect(totalBalance(data)).toBe(30000)
})
test('ingresos y transferencias se validan y se editan', () => {
  const data = defaultData()
  expect(saveEntry(data, { ...base, kind: 'transferencia', toId: 'debito' }, HOY))
    .toEqual({ ok: false, error: 'Elige dos cuentas distintas' })
  expect(saveEntry(data, { ...base, kind: 'ingreso', accountId: 'x' }, HOY))
    .toEqual({ ok: false, error: 'Elige una cuenta' })
  const first = ok(saveEntry(data, { ...base, kind: 'ingreso', categoryId: null }, HOY))
  const edited = ok(saveEntry(first, { ...base, kind: 'ingreso', amount: '25' }, HOY, first.incomes[0]!.id))
  expect(edited.incomes).toHaveLength(1)
  expect(edited.incomes[0]!.amountCents).toBe(2500)
})

test('un pago vence en su día, se confirma y no se repite ese mes', () => {
  let data = ok(addBill(defaultData(), { name: 'Internet', amount: '80', day: '29', categoryId: 'casa',
    accountId: 'debito' }, HOY))
  expect(dueBills(data, '2026-12-28')).toEqual([])
  expect(dueBills(data, HOY).map((b) => b.name)).toEqual(['Internet'])
  data = ok(payBill(data, data.bills[0]!.id, HOY))
  expect(data.expenses[0]).toMatchObject({ amountCents: 8000, categoryId: 'casa', accountId: 'debito', note: 'Internet' })
  expect(dueBills(data, HOY)).toEqual([])
  expect(dueBills(data, '2027-01-29')).toHaveLength(1)
  expect(dueBills(skipBill(data, data.bills[0]!.id), '2027-01-29')).toEqual([])
})
test('el día 31 vence el último día de los meses cortos', () => {
  let data = ok(addBill(defaultData(), { name: 'Luz', amount: '50', day: '31', categoryId: 'casa', accountId: 'debito' }, HOY))
  data = skipBill(skipBill(data, data.bills[0]!.id), data.bills[0]!.id)
  expect(dueBills(data, '2027-02-27')).toEqual([])
  expect(dueBills(data, '2027-02-28')).toHaveLength(1)
})
test.each([
  [{ name: ' ' }, 'Escribe un nombre'], [{ amount: '0' }, 'Escribe un monto válido'],
  [{ day: '32' }, 'El día va de 1 a 31'], [{ categoryId: 'x' }, 'Elige una categoría'],
])('pago inválido %o', (patch, error) =>
  expect(addBill(defaultData(), { name: 'Luz', amount: '5', day: '3', categoryId: 'casa', accountId: 'debito', ...patch }, HOY))
    .toEqual({ ok: false, error }))
