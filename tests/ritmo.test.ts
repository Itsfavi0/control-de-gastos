// @vitest-environment jsdom
import { afterEach, expect, test, vi } from 'vitest'
import { daysToPayday, versusPrevious } from '../src/domain/pace'
import { $, click, expense, HOY, open, text } from './ui'

afterEach(() => vi.unstubAllGlobals())

test('días hasta el 22 del mes siguiente al último sueldo', () => {
  expect(daysToPayday(['2026-12-21'], HOY)).toBe(24)
  expect(daysToPayday(['2026-11-19', '2026-12-21'], '2027-01-21')).toBe(1)
})
test('sin estimación si el sueldo ya debió llegar o no hay fechas', () => {
  expect(daysToPayday(['2026-12-21'], '2027-01-22')).toBeNull()
  expect(daysToPayday([], HOY)).toBeNull()
})
test('compara el periodo actual con los mismos días del anterior', () => {
  const list = [expense({ amountCents: 3000 }),
    expense({ id: 'b', date: '2026-11-25', amountCents: 1000 }),
    expense({ id: 'tarde', date: '2026-12-15', amountCents: 9000 })]
  expect(versusPrevious(list, ['2026-11-20', '2026-12-21'], 0, HOY)).toEqual({ diffCents: 2000, sameDays: true })
  expect(versusPrevious(list, ['2026-11-20', '2026-12-21'], 1, HOY)).toBeNull()
})
test('dos periodos cerrados se comparan completos', () => {
  const list = [expense({ date: '2026-11-25', amountCents: 500 }),
    expense({ id: 'b', date: '2026-10-30', amountCents: 800 })]
  expect(versusPrevious(list, ['2026-10-20', '2026-11-20', '2026-12-21'], 1, HOY))
    .toEqual({ diffCents: -300, sameDays: false })
})

test('con tope, Anotar y Mes dicen cuánto se puede gastar por día', () => {
  open({ limitCents: 240000, expenses: [expense()] })
  expect(text('por-dia')).toBe('S/ 99.25 por día hasta el 22/01')
  click('tab-mes')
  expect(text('por-dia')).toBe('S/ 99.25 por día hasta el 22/01')
})
test('sin tope o pasado del tope no hay cifra por día', () => {
  open({ expenses: [expense()] })
  expect($('por-dia')).toBeNull()
  open({ limitCents: 1000, expenses: [expense()] })
  expect($('por-dia')).toBeNull()
})
test('Mes muestra la comparación con el periodo anterior', () => {
  open({ paydays: ['2026-11-20', '2026-12-21'],
    expenses: [expense({ amountCents: 3000 }), expense({ id: 'b', date: '2026-11-25', amountCents: 1000 })] })
  click('tab-mes')
  expect(text('comparacion')).toBe('S/ 20.00 más que a estas alturas del periodo anterior')
  click('periodo-anterior')
  expect($('comparacion')).toBeNull()
  expect($('por-dia')).toBeNull()
})

test('Guardar está en una barra fija que sube con el teclado', () => {
  const listeners: (() => void)[] = []
  const viewport = { height: 800, offsetTop: 0, addEventListener: (_: string, f: () => void) => listeners.push(f) }
  vi.stubGlobal('visualViewport', viewport)
  vi.stubGlobal('innerHeight', 800)
  open()
  click('tab-anotar')
  expect($('guardar').closest('.savebar')).not.toBeNull()
  expect($('error').closest('.savebar')).not.toBeNull()
  viewport.height = 460
  listeners.forEach((f) => f())
  expect(document.documentElement.style.getPropertyValue('--keyboard')).toBe('340px')
  expect(document.documentElement.classList.contains('typing')).toBe(true)
  viewport.height = 800
  listeners.forEach((f) => f())
  expect(document.documentElement.classList.contains('typing')).toBe(false)
})
