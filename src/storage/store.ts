import { defaultData, isAppData, type AppData } from '../domain/types'

export const STORAGE_KEY = 'control-gastos'

export type Loaded = { ok: true; data: AppData } | { ok: false; raw: string }

/** Nunca escribe: datos ilegibles se devuelven tal cual para poder rescatarlos. */
export function loadData(storage: Storage): Loaded {
  const raw = storage.getItem(STORAGE_KEY)
  if (raw === null) return { ok: true, data: defaultData() }
  try {
    const parsed: unknown = JSON.parse(raw)
    return isAppData(parsed) ? { ok: true, data: parsed } : { ok: false, raw }
  } catch {
    return { ok: false, raw }
  }
}

export function saveData(storage: Storage, data: AppData): boolean {
  if (!isAppData(data)) return false
  try {
    storage.setItem(STORAGE_KEY, JSON.stringify(data))
    return true
  } catch {
    return false
  }
}
