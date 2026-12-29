// @vitest-environment jsdom
import { expect, test } from 'vitest'
import { defaultData } from '../src/domain/types'
import { $, click, expense, open, stored, text, type } from './ui'
import { fullStorage, mem } from './helpers'

test('primer arranque pide la fecha de pago', () => {
  const s = open(null)
  expect(document.body.textContent).toContain('¿Cuándo te pagaron por última vez?')
  expect($('monto')).toBeNull()
  type('fecha-pago', '2026-12-21')
  click('guardar-pago')
  expect(stored(s).paydays).toEqual(['2026-12-21'])
  expect($('monto')).not.toBeNull()
})
test('anotar actualiza el total y vacía el monto', () => {
  const s = open()
  type('monto', '18,50')
  click('categoria-comida')
  click('guardar')
  expect(text('total')).toBe('S/ 18.50')
  expect($('monto').value).toBe('')
  expect(stored(s).expenses).toHaveLength(1)
})
test('sin categoría avisa y conserva el monto', () => {
  open()
  type('monto', '7')
  click('guardar')
  expect(text('error')).toBe('Elige una categoría')
  expect($('monto').value).toBe('7')
})
test('dos toques seguidos crean un solo gasto y sin error', () => {
  const s = open()
  type('monto', '5')
  click('categoria-casa')
  click('guardar')
  click('guardar')
  expect(stored(s).expenses).toHaveLength(1)
  expect(text('error')).toBe('')
})
test('si no se puede guardar avisa y conserva lo escrito', () => {
  open({}, fullStorage({ 'control-gastos': JSON.stringify({ ...defaultData(), paydays: ['2026-12-21'] }) }))
  type('monto', '9')
  click('categoria-salud')
  click('guardar')
  expect(text('error')).toContain('No se pudo guardar')
  expect($('monto').value).toBe('9')
  expect(text('total')).toBe('S/ 0.00')
})
test('recordatorio de sueldo', () => {
  const s = open({ paydays: ['2026-11-20'] })
  type('fecha-pago', '2026-12-21')
  click('ya-me-pagaron')
  expect(stored(s).paydays).toEqual(['2026-11-20', '2026-12-21'])
  expect($('ya-me-pagaron')).toBeNull()
})
test('datos corruptos: pantalla de recuperación sin escribir nada', () => {
  const s = mem({ 'control-gastos': '{roto' })
  open({}, s)
  expect(document.body.textContent).toContain('No se pueden leer tus datos')
  expect($('monto')).toBeNull()
  expect(s.getItem('control-gastos')).toBe('{roto')
})
test('la nota se muestra como texto, no como HTML', () => {
  open({ expenses: [expense({ note: '<img src=x>' })] })
  click('tab-mes')
  expect(document.querySelector('img')).toBeNull()
  expect(document.body.textContent).toContain('<img src=x>')
})
