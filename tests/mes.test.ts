// @vitest-environment jsdom
import { afterEach, expect, test, vi } from 'vitest'
import { $, click, expense, open, stored, text, type } from './ui'

afterEach(() => vi.unstubAllGlobals())

const openMes = (data = {}) => {
  const s = open({ expenses: [expense()], ...data })
  click('tab-mes')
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
