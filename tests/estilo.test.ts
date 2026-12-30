// @vitest-environment jsdom
import { expect, test } from 'vitest'
import { $, change, click, expense, open, stored, text, type } from './ui'

const two = [expense(), expense({ id: 'b', categoryId: 'casa', amountCents: 500 })]

test('el ojo oculta los montos y lo recuerda al volver a abrir', () => {
  const s = open({ expenses: two, limitCents: 100000 })
  click('ocultar-montos')
  expect(document.body.textContent).not.toMatch(/\d\.\d\d/)
  click('tab-mes')
  expect(document.body.textContent).not.toMatch(/\d\.\d\d/)
  open({}, s)
  expect(text('gastado')).toBe('- ••••••')
  click('ocultar-montos')
  expect(text('gastado')).toBe('- S/ 23.00')
  expect(stored(s).expenses).toHaveLength(2)
})
test('Inicio filtra por cuenta', () => {
  open({ expenses: [expense(), expense({ id: 'b', accountId: 'efectivo', amountCents: 500 })] })
  change('filtro-cuenta', 'efectivo')
  expect($('gasto-a')).toBeNull()
  expect(text('gastado')).toBe('- S/ 5.00')
  change('filtro-cuenta', '')
  expect(text('gastado')).toBe('- S/ 23.00')
})
test('Inicio cambia de periodo', () => {
  open({ paydays: ['2026-11-20', '2026-12-21'],
    expenses: [expense(), expense({ id: 'n', date: '2026-11-25', amountCents: 700 })] })
  change('filtro-periodo', '1')
  expect(text('gastado')).toBe('- S/ 7.00')
  expect($('gasto-n')).not.toBeNull()
})
test('Historial filtra por categoría y el filtro se suelta al cambiar de pestaña', () => {
  open({ expenses: two })
  click('tab-historial')
  click('solo-casa')
  expect($('gasto-a')).toBeNull()
  expect(text('total')).toBe('S/ 5.00')
  click('tab-inicio')
  click('tab-mes')
  expect(text('total')).toBe('S/ 23.00')
})

test('en Cuentas se escribe el saldo y la deuda de la tarjeta', () => {
  const s = open({ expenses: [expense()] })
  click('poner-saldos')
  for (const [id, value] of [['efectivo', '0'], ['debito', '1000'], ['credito', '200']]) {
    click(`tarjeta-${id}`)
    type(`saldo-${id}`, value!)
    click(`guardar-saldo-${id}`)
  }
  expect(text('total')).toBe('S/ 800.00')
  expect(stored(s).accounts.map((a) => a.openingCents)).toEqual([0, 101800, -20000])
  click('tab-inicio')
  expect($('poner-saldos')).toBeNull()
})
test('ingreso y transferencia desde la pantalla de anotar', () => {
  const s = open()
  click('tab-anotar')
  click('tipo-ingreso')
  type('monto', '100')
  click('cuenta-debito')
  click('guardar')
  expect(text('ingresado')).toBe('+ S/ 100.00')
  click('tab-anotar')
  click('tipo-transferencia')
  type('monto', '30')
  click('cuenta-debito')
  click('destino-efectivo')
  click('guardar')
  expect(stored(s).transfers[0]).toMatchObject({ fromId: 'debito', toId: 'efectivo', amountCents: 3000 })
  expect(text('ingresado')).toBe('+ S/ 100.00')
})
test('un pago se guarda, avisa en Inicio y se confirma', () => {
  const s = open()
  click('tab-pagos')
  type('recibo-nombre', 'Internet')
  type('recibo-monto', '80')
  type('recibo-dia', '5')
  click('agregar-recibo')
  expect(stored(s).expenses).toHaveLength(0)
  click('tab-inicio')
  click('pagos-vencidos')
  click(`pagar-${stored(s).bills[0]!.id}`)
  expect(stored(s).expenses[0]).toMatchObject({ amountCents: 8000, note: 'Internet' })
  click('tab-inicio')
  expect($('pagos-vencidos')).toBeNull()
})
