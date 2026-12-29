import { expect, test } from 'vitest'
import { addCategory, renameCategory, setHidden } from '../src/domain/categories'
import { defaultData, type AppData } from '../src/domain/types'

test('añadir y renombrar', () => {
  const r = addCategory(defaultData(), '  Mascota ')
  expect(r.ok && r.data.categories.at(-1)!.name).toBe('Mascota')
  const n = renameCategory(defaultData(), 'comida', 'Alimentos')
  expect(n.ok && n.data.categories[0]).toEqual({ id: 'comida', name: 'Alimentos', hidden: false })
  expect(renameCategory(defaultData(), 'comida', 'COMIDA').ok).toBe(true)
})
test('nombre vacío o repetido se rechaza', () => {
  expect(addCategory(defaultData(), ' ')).toEqual({ ok: false, error: 'Escribe un nombre' })
  expect(addCategory(defaultData(), 'comida')).toEqual({ ok: false, error: 'Ya existe una categoría con ese nombre' })
  expect(renameCategory(defaultData(), 'casa', 'Salud').ok).toBe(false)
})
test('no se puede ocultar la última visible', () => {
  const data: AppData = { ...defaultData(), categories: [{ id: 'a', name: 'A', hidden: false }] }
  expect(setHidden(data, 'a', true)).toEqual({ ok: false, error: 'Debe quedar al menos una categoría visible' })
})
