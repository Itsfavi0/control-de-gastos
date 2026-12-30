// @vitest-environment jsdom
import { expect, test } from 'vitest'
import { $, change, click, expense, open, stored, text } from './ui'

const two = [expense(), expense({ id: 'b', categoryId: 'casa', amountCents: 500 })]

test('el ojo oculta los montos y lo recuerda al volver a abrir', () => {
  const s = open({ expenses: two, limitCents: 100000 })
  click('ocultar-montos')
  expect(document.body.textContent).not.toMatch(/\d\.\d\d/)
  click('tab-mes')
  expect(document.body.textContent).not.toMatch(/\d\.\d\d/)
  open({}, s)
  expect(text('total')).toBe('••••••')
  click('ocultar-montos')
  expect(text('total')).toBe('S/ 23.00')
  expect(stored(s).expenses).toHaveLength(2)
})
test('Inicio filtra por categoría', () => {
  open({ expenses: two })
  change('filtro-categoria', 'casa')
  expect($('gasto-a')).toBeNull()
  expect(text('total')).toBe('S/ 5.00')
  change('filtro-categoria', '')
  expect(text('total')).toBe('S/ 23.00')
})
test('Inicio cambia de periodo', () => {
  open({ paydays: ['2026-11-20', '2026-12-21'],
    expenses: [expense(), expense({ id: 'n', date: '2026-11-25', amountCents: 700 })] })
  change('filtro-periodo', '1')
  expect(text('total')).toBe('S/ 7.00')
  expect($('hoy')).toBeNull()
  expect($('gasto-n')).not.toBeNull()
})
test('Historial filtra por categoría y el filtro se suelta al cambiar de pestaña', () => {
  open({ expenses: two })
  click('tab-historial')
  click('solo-casa')
  expect($('gasto-a')).toBeNull()
  expect(text('total')).toBe('S/ 5.00')
  click('tab-mes')
  expect(text('total')).toBe('S/ 23.00')
})
