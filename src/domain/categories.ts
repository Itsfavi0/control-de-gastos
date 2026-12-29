import type { Result } from './expenses'
import type { AppData } from './types'

function checkName(data: AppData, name: string, ownId?: string): string | null {
  if (!name) return 'Escribe un nombre'
  const taken = data.categories.some((c) => c.id !== ownId && c.name.toLowerCase() === name.toLowerCase())
  return taken ? 'Ya existe una categoría con ese nombre' : null
}

export function addCategory(data: AppData, name: string): Result {
  const clean = name.trim()
  const error = checkName(data, clean)
  if (error) return { ok: false, error }
  const category = { id: crypto.randomUUID(), name: clean, hidden: false }
  return { ok: true, data: { ...data, categories: [...data.categories, category] } }
}

export function renameCategory(data: AppData, id: string, name: string): Result {
  const clean = name.trim()
  const error = checkName(data, clean, id)
  if (error) return { ok: false, error }
  const categories = data.categories.map((c) => (c.id === id ? { ...c, name: clean } : c))
  return { ok: true, data: { ...data, categories } }
}

export function setHidden(data: AppData, id: string, hidden: boolean): Result {
  const categories = data.categories.map((c) => (c.id === id ? { ...c, hidden } : c))
  if (categories.every((c) => c.hidden)) return { ok: false, error: 'Debe quedar al menos una categoría visible' }
  return { ok: true, data: { ...data, categories } }
}
