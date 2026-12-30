// @vitest-environment jsdom
import { expect, test } from 'vitest'
import { pressKey } from '../src/domain/money'
import { $, click, expense, open, stored, text } from './ui'

const press = (keys: string) => [...keys].reduce((v, k) => pressKey(v, k === '<' ? 'back' : k), '')

test('el teclado numérico arma montos válidos', () => {
  expect(press('18.50')).toBe('18.50')
  expect(press('.5')).toBe('0.5')
  expect(press('05')).toBe('5')
  expect(press('1..239')).toBe('1.23')
  expect(press('1234567890')).toBe('123456789')
  expect(press('12<<<')).toBe('')
})
test('se anota un gasto solo con toques y se vuelve a Inicio', () => {
  const s = open()
  click('tab-anotar')
  for (const k of ['tecla-1', 'tecla-8', 'tecla-punto', 'tecla-5']) click(k)
  click('categoria-comida')
  click('guardar')
  expect(stored(s).expenses[0]!.amountCents).toBe(1850)
  expect($('monto')).toBeNull()
  expect(text('gastado')).toBe('- S/ 18.50')
})
test('Anotar ocupa toda la pantalla y se cierra sin perder lo escrito', () => {
  open()
  click('tab-anotar')
  expect(document.getElementById('app')!.classList.contains('entry')).toBe(true)
  click('tecla-7')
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
