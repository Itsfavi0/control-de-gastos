// @vitest-environment jsdom
import { expect, test } from 'vitest'
import { $, click, expense, open, stored, text, type } from './ui'

test('anotar abre con el monto listo para escribir en el teclado del teléfono', () => {
  open()
  click('tab-anotar')
  expect($('monto').getAttribute('inputmode')).toBe('decimal')
  expect(document.activeElement).toBe($('monto'))
  expect(document.querySelector('.keypad')).toBeNull()
})
test('editar no abre el teclado', () => {
  open({ expenses: [expense()] })
  click('gasto-a')
  expect(document.activeElement).not.toBe($('monto'))
})
test('cada fila dice lo elegido, abre su lista y la cierra al elegir', () => {
  const s = open()
  click('tab-anotar')
  const list = () => $<HTMLElement>('lista-categoria')
  expect(text('fila-categoria')).toContain('Elegir')
  expect(list().hidden).toBe(true)
  click('fila-categoria')
  expect(list().hidden).toBe(false)
  click('categoria-casa')
  expect(list().hidden).toBe(true)
  expect(text('fila-categoria')).toContain('Casa')
  expect(text('fila-cuenta')).toContain('Efectivo')
  type('monto', '12,5')
  click('guardar')
  expect(stored(s).expenses[0]).toMatchObject({ amountCents: 1250, categoryId: 'casa' })
})
test('el tipo de movimiento se cambia desde el título', () => {
  open()
  click('tab-anotar')
  expect(text('fila-tipo')).toContain('Gasto')
  click('fila-tipo')
  click('tipo-transferencia')
  expect(text('fila-tipo')).toContain('Transferencia')
  expect($<HTMLElement>('fila-categoria').closest<HTMLElement>('.choice')!.hidden).toBe(true)
  expect($<HTMLElement>('fila-destino').closest<HTMLElement>('.choice')!.hidden).toBe(false)
})
