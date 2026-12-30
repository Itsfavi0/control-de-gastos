// @vitest-environment jsdom
import { afterEach, expect, test, vi } from 'vitest'
import { $, change, click, expense, open, stored, text, type } from './ui'

afterEach(() => vi.unstubAllGlobals())

const openAjustes = (data = {}) => {
  const s = open(data)
  click('tab-ajustes')
  return s
}
const shareWith = (share: () => Promise<void>) =>
  vi.stubGlobal('navigator', { canShare: () => true, share })
const pick = (content: string) => {
  Object.defineProperty($('restaurar'), 'files', { value: [new File([content], 'r.json')], configurable: true })
  $('restaurar').dispatchEvent(new Event('change'))
}

test('tipo de cambio', () => {
  const s = openAjustes()
  type('tipo-cambio', '3,755')
  click('guardar-cambio')
  expect(stored(s).usdRate).toBe(3.755)
  type('tipo-cambio', 'abc')
  click('guardar-cambio')
  expect(stored(s).usdRate).toBe(3.755)
  expect(text('error-cambio')).toBe('Escribe un número, por ejemplo 3.75')
})
test('compartir cancelado no cuenta como respaldo', async () => {
  shareWith(() => Promise.reject(Object.assign(new Error(), { name: 'AbortError' })))
  const s = openAjustes({ expenses: [expense()] })
  click('respaldar')
  await new Promise((r) => setTimeout(r))
  expect(stored(s).lastBackupAt).toBeNull()
})
test('compartir completado marca el respaldo', async () => {
  shareWith(() => Promise.resolve())
  const s = openAjustes({ expenses: [expense()] })
  click('respaldar')
  await vi.waitFor(() => expect(stored(s).lastBackupAt).toBe('2026-12-29'))
})
test('restaurar un archivo inválido no cambia nada', async () => {
  const s = openAjustes({ expenses: [expense()] })
  pick('hola')
  await vi.waitFor(() => expect(document.body.textContent).toContain('Este archivo no es un respaldo válido'))
  expect(stored(s).expenses).toHaveLength(1)
})
test('restaurar un respaldo válido reemplaza los datos tras confirmar', async () => {
  vi.stubGlobal('confirm', () => true)
  const s = openAjustes({ expenses: [expense()] })
  pick(JSON.stringify({ ...stored(s), expenses: [] }))
  await vi.waitFor(() => expect(stored(s).expenses).toHaveLength(0))
})
test('fechas de pago: añadir, corregir, borrar, nunca la última', () => {
  const s = openAjustes()
  expect($('borrar-pago-2026-12-21').hasAttribute('disabled')).toBe(true)
  type('nuevo-pago', '2026-11-20')
  click('agregar-pago')
  change('pago-2026-12-21', '2026-12-22')
  expect(stored(s).paydays).toEqual(['2026-11-20', '2026-12-21'])
  click('guardar-pago-2026-12-21')
  expect(stored(s).paydays).toEqual(['2026-11-20', '2026-12-22'])
  type('pago-2026-12-22', '2027-01-05')
  click('guardar-pago-2026-12-22')
  expect(stored(s).paydays).toEqual(['2026-11-20', '2026-12-22'])
  click('borrar-pago-2026-11-20')
  expect(stored(s).paydays).toEqual(['2026-12-22'])
})
test('aviso de respaldo en Inicio y Ajustes', () => {
  open({ expenses: [expense({ createdAt: '2026-12-01' })] })
  expect($('aviso-respaldo')).not.toBeNull()
  click('tab-ajustes')
  expect($('aviso-respaldo')).not.toBeNull()
})
test('tope mensual: guardar, vaciar y rechazar texto', () => {
  const s = openAjustes()
  type('tope-monto', '1500')
  click('guardar-tope')
  expect(stored(s).limitCents).toBe(150000)
  type('tope-monto', 'mucho')
  click('guardar-tope')
  expect(stored(s).limitCents).toBe(150000)
  type('tope-monto', '')
  click('guardar-tope')
  expect(stored(s).limitCents).toBeNull()
})
test('una categoría oculta sale de Anotar pero sus gastos conservan el nombre', () => {
  const s = openAjustes({ expenses: [expense()] })
  click('ocultar-comida')
  expect(stored(s).categories[0]!.hidden).toBe(true)
  click('tab-anotar')
  expect($('categoria-comida')).toBeNull()
  click('tab-historial')
  expect($('gasto-a').textContent).toContain('Comida')
})
test('un fallo al compartir no cuenta como respaldo y se avisa', async () => {
  shareWith(() => Promise.reject(Object.assign(new Error(), { name: 'NotAllowedError' })))
  const s = openAjustes({ expenses: [expense()] })
  click('respaldar')
  await vi.waitFor(() => expect(document.body.textContent).toContain('No se pudo compartir el archivo'))
  expect(stored(s).lastBackupAt).toBeNull()
})
test('corregir un pago a una fecha que ya existe no borra ninguno', () => {
  const s = openAjustes({ paydays: ['2026-11-20', '2026-12-21'] })
  type('pago-2026-12-21', '2026-11-20')
  click('guardar-pago-2026-12-21')
  expect(stored(s).paydays).toEqual(['2026-11-20', '2026-12-21'])
  expect(text('error-pago')).toBe('Ya tienes un pago en esa fecha')
})
test('restaurar dice qué se va a reemplazar', async () => {
  const ask = vi.fn((_message: string) => false)
  vi.stubGlobal('confirm', ask)
  const s = openAjustes({ expenses: [expense(), expense({ id: 'b', date: '2026-12-28' })] })
  pick(JSON.stringify({ ...stored(s), expenses: [expense({ date: '2026-12-02' })] }))
  await vi.waitFor(() => expect(ask).toHaveBeenCalled())
  expect(ask.mock.calls[0]![0]).toContain('Respaldo: 1 gasto, el último del 02/12/2026.')
  expect(ask.mock.calls[0]![0]).toContain('Ahora tienes: 2 gastos, el último del 29/12/2026.')
  expect(stored(s).expenses).toHaveLength(2)
})
