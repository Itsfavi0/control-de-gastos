// @vitest-environment jsdom
import { afterEach, expect, test, vi } from 'vitest'
import { defaultData } from '../src/domain/types'
import { saveData } from '../src/storage/store'
import { mem } from './helpers'
import { $, click, expense, open, stored, text, type } from './ui'

afterEach(() => vi.unstubAllGlobals())
const input = (id: string, value: string) => { type(id, value); $(id).dispatchEvent(new Event('input')) }

test('confirma lo guardado, también si la fecha es de un periodo anterior', () => {
  open()
  click('tab-anotar')
  type('monto', '12')
  type('fecha', '2026-12-01')
  click('categoria-casa')
  click('guardar')
  expect(text('aviso')).toBe('Guardado: S/ 12.00 en Casa')
})
test('lo escrito no se pierde al cambiar de pestaña ni al marcar el sueldo', () => {
  open({ paydays: ['2026-11-20'] })
  click('tab-anotar')
  input('monto', '33')
  click('categoria-salud')
  input('nota', 'farmacia')
  click('cerrar')
  type('fecha-pago', '2026-12-21')
  click('ya-me-pagaron')
  click('tab-anotar')
  expect($('monto').value).toBe('33')
  expect($('nota').value).toBe('farmacia')
  expect($('categoria-salud').getAttribute('aria-pressed')).toBe('true')
})
test('muestra lo gastado hoy', () => {
  open({ expenses: [expense(), expense({ id: 'b', date: '2026-12-28', amountCents: 500 })] })
  expect(text('hoy')).toBe('S/ 18.00')
  expect(text('total')).toBe('S/ 23.00')
})
test('el medio de pago se elige con un toque', () => {
  const s = open()
  click('tab-anotar')
  type('monto', '4')
  click('categoria-comida')
  click('medio-debito')
  click('guardar')
  expect(stored(s).expenses[0]!.method).toBe('debito')
})
test('los gastos se agrupan por día con su subtotal', () => {
  open({ expenses: [expense(), expense({ id: 'b' }), expense({ id: 'c', date: '2026-12-28', amountCents: 500 })] })
  click('tab-historial')
  expect(text('dia-2026-12-29')).toBe('HoyS/ 36.00')
  expect(text('dia-2026-12-28')).toBe('AyerS/ 5.00')
})
test('al editar en dólares se ve y se puede corregir el tipo de cambio', () => {
  const s = open({ expenses: [expense({ currency: 'USD', rate: 35, amountCents: 1000 })] })
  click('tab-historial')
  click('gasto-a')
  expect($('cambio').value).toBe('35')
  type('cambio', '3.5')
  click('guardar')
  expect(stored(s).expenses[0]!.rate).toBe(3.5)
})
test('editar en un periodo anterior vuelve a ese periodo', () => {
  open({ paydays: ['2026-11-20', '2026-12-21'], expenses: [expense({ date: '2026-11-25' })] })
  click('tab-historial')
  click('periodo-anterior')
  click('gasto-a')
  type('monto', '7')
  click('guardar')
  expect(text('total')).toBe('S/ 7.00')
})
test('no se guardan datos que luego no se podrían leer', () => {
  const s = mem()
  expect(saveData(s, { ...defaultData(), paydays: ['12026-12-21'] })).toBe(false)
  expect(s.getItem('control-gastos')).toBeNull()
})
