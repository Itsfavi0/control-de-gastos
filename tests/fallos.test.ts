// @vitest-environment jsdom
import { afterEach, expect, test, vi } from 'vitest'
import { addExpense } from '../src/domain/expenses'
import { defaultData } from '../src/domain/types'
import { startApp } from '../src/ui/app'
import { mem } from './helpers'
import { $, change, click, expense, open, stored, text, type } from './ui'

afterEach(() => vi.unstubAllGlobals())

test('una categoría que ya no existe se rechaza', () =>
  expect(addExpense(defaultData(), { amount: '5', currency: 'PEN', categoryId: 'mascotas', accountId: 'debito',
    date: '2026-12-29', note: '' }, '2026-12-29')).toEqual({ ok: false, error: 'Elige una categoría' }))
test('restaurar descarta el gasto a medio anotar', async () => {
  vi.stubGlobal('confirm', () => true)
  const s = open()
  click('tab-anotar')
  type('monto', '5')
  $('monto').dispatchEvent(new Event('input'))
  click('cerrar')
  click('tab-ajustes')
  const content = JSON.stringify({ ...stored(s), usdRate: 4 })
  Object.defineProperty($('restaurar'), 'files', { value: [new File([content], 'r.json')] })
  $('restaurar').dispatchEvent(new Event('change'))
  await vi.waitFor(() => expect(stored(s).usdRate).toBe(4))
  click('tab-anotar')
  expect($('monto').value).toBe('')
})
test('renombrar no redibuja, así el siguiente toque no se pierde', () => {
  const s = open()
  click('tab-ajustes')
  const next = $('tab-historial')
  change('nombre-comida', 'Alimentos')
  expect(stored(s).categories[0]!.name).toBe('Alimentos')
  expect(next.isConnected).toBe(true)
})
test('cambiar de pestaña y editar empiezan arriba; al volver se recupera la posición', () => {
  open({ expenses: [expense()] })
  const scroll = vi.fn()
  vi.stubGlobal('scrollTo', scroll)
  click('tab-historial')
  expect(scroll).toHaveBeenLastCalledWith(0, 0)
  vi.stubGlobal('scrollY', 900)
  click('gasto-a')
  expect(scroll).toHaveBeenLastCalledWith(0, 0)
  click('guardar')
  expect(scroll).toHaveBeenLastCalledWith(0, 900)
})
test('un cambio de día no descarta una edición abierta', () => {
  let today = '2026-12-29'
  const s = mem({ 'control-gastos': JSON.stringify({ ...defaultData(), paydays: ['2026-12-21'], expenses: [expense()] }) })
  document.body.innerHTML = '<main id="app"></main>'
  startApp(document.getElementById('app')!, s, () => today)
  click('tab-historial')
  click('gasto-a')
  type('monto', '99')
  today = '2026-12-30'
  document.dispatchEvent(new Event('visibilitychange'))
  expect($('monto')?.value).toBe('99')
})
test('tipo de cambio vacío al editar: el mensaje señala el campo', () => {
  open({ expenses: [expense()] })
  click('tab-historial')
  click('gasto-a')
  click('moneda')
  click('guardar')
  expect(text('error')).toBe('Escribe un tipo de cambio válido')
})
