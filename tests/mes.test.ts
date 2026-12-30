// @vitest-environment jsdom
import { afterEach, expect, test, vi } from 'vitest'
import { $, click, expense, open, stored, text, type } from './ui'

afterEach(() => vi.unstubAllGlobals())

const openMes = (data = {}) => {
  const s = open({ expenses: [expense()], ...data })
  click('tab-historial')
  return s
}

test('muestra el total y la lista del periodo actual', () => {
  openMes({ expenses: [expense(), expense({ id: 'viejo', date: '2026-12-01', amountCents: 99900 })] })
  expect(text('total')).toBe('S/ 18.00')
  expect($('gasto-a')).not.toBeNull()
  expect($('gasto-viejo')).toBeNull()
})
test('editar cambia el total', () => {
  openMes()
  click('gasto-a')
  expect($('monto').value).toBe('18.00')
  type('monto', '20')
  click('guardar')
  expect(text('total')).toBe('S/ 20.00')
})
test('borrar pide confirmación', () => {
  const s = openMes()
  click('gasto-a')
  vi.stubGlobal('confirm', () => false)
  click('borrar')
  expect(stored(s).expenses).toHaveLength(1)
  vi.stubGlobal('confirm', () => true)
  click('borrar')
  expect(stored(s).expenses).toHaveLength(0)
  expect(text('total')).toBe('S/ 0.00')
})
test('periodos anteriores, incluido lo previo al primer sueldo', () => {
  openMes({ paydays: ['2026-11-20', '2026-12-21'], expenses: [expense(),
    expense({ id: 'nov', date: '2026-11-25', amountCents: 500 }),
    expense({ id: 'oct', date: '2026-10-01', amountCents: 700 })] })
  expect($('periodo-siguiente').hasAttribute('disabled')).toBe(true)
  click('periodo-anterior')
  expect(text('total')).toBe('S/ 5.00')
  click('periodo-anterior')
  expect(text('periodo')).toBe('Antes del primer sueldo')
  expect(text('total')).toBe('S/ 7.00')
  expect($('periodo-anterior').hasAttribute('disabled')).toBe(true)
})
test('tope: cuánto queda, con texto de aviso', () => {
  openMes({ limitCents: 2000 })
  click('tab-mes')
  expect(text('tope')).toBe('Cerca del tope: te quedan S/ 2.00')
  click('tab-inicio')
  expect(text('tope')).toBe('Cerca del tope: te quedan S/ 2.00')
})
test('si no se puede borrar, se avisa', () => {
  const s = openMes()
  s.setItem = () => { throw new Error('QuotaExceededError') }
  click('gasto-a')
  vi.stubGlobal('confirm', () => true)
  click('borrar')
  expect(document.body.textContent).toContain('No se pudo guardar')
})
