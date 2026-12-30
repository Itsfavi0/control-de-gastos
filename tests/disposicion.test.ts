// @vitest-environment jsdom
import { expect, test } from 'vitest'
import { $, click, expense, open, text, type } from './ui'

test('Anotar ocupa toda la pantalla y se cierra sin perder lo escrito', () => {
  open()
  click('tab-anotar')
  expect(document.getElementById('app')!.classList.contains('entry')).toBe(true)
  type('monto', '7')
  $('monto').dispatchEvent(new Event('input'))
  click('cerrar')
  expect(document.getElementById('app')!.classList.contains('entry')).toBe(false)
  click('tab-anotar')
  expect($('monto').value).toBe('7')
})
test('Inicio lista los gastos recientes y deja editarlos', () => {
  open({ expenses: [expense()] })
  click('gasto-a')
  expect($('monto').value).toBe('18.00')
  click('cerrar')
  expect($('gasto-a')).not.toBeNull()
})
test('Inicio corta la lista larga y lleva al resumen', () => {
  const many = Array.from({ length: 12 }, (_, i) => expense({ id: `g${i}`, date: `2026-12-${28 - i % 7}` }))
  open({ expenses: many })
  expect(document.querySelectorAll('.row-item').length).toBeLessThan(12)
  click('ver-todo')
  expect(document.querySelectorAll('.row-item')).toHaveLength(12)
})
test('Resumen dibuja el reparto por categoría', () => {
  open({ expenses: [expense(), expense({ id: 'b', categoryId: 'casa', amountCents: 5400 })] })
  click('tab-mes')
  expect(text('mayor')).toBe('75%Casa')
})
test('Ajustes muestra el valor actual y recuerda la sección abierta', () => {
  open({ limitCents: 150000 })
  click('tab-ajustes')
  const group = () => document.querySelector<HTMLDetailsElement>('[data-testid="grupo-tope"]')!
  expect(group().querySelector('summary')!.textContent).toContain('S/ 1,500.00')
  group().open = true
  group().dispatchEvent(new Event('toggle'))
  click('guardar-tope')
  expect(group().open).toBe(true)
})
