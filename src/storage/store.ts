import { readData } from '../domain/migrate'
import { defaultData, isAppData, type AppData } from '../domain/types'

export const STORAGE_KEY = 'control-gastos'
/** Copia intacta de lo que había antes de pasar al formato actual. */
const OLD_KEY = 'control-gastos-v1'

export type Loaded = { ok: true; data: AppData } | { ok: false; raw: string }

/** Nunca escribe: datos ilegibles se devuelven tal cual para poder rescatarlos. */
export function loadData(storage: Storage): Loaded {
  const raw = storage.getItem(STORAGE_KEY)
  if (raw === null) return { ok: true, data: defaultData() }
  try {
    const parsed: unknown = JSON.parse(raw)
    const data = readData(parsed)
    return data ? { ok: true, data } : { ok: false, raw }
  } catch {
    return { ok: false, raw }
  }
}

export function saveData(storage: Storage, data: AppData): boolean {
  if (!isAppData(data)) return false
  try {
    const before = storage.getItem(STORAGE_KEY)
    if (before && /^\{"version":1[,}]/.test(before)) storage.setItem(OLD_KEY, before)
    storage.setItem(STORAGE_KEY, JSON.stringify(data))
    return true
  } catch {
    return false
  }
}
