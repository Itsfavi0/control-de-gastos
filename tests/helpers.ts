export function mem(init: Record<string, string> = {}): Storage {
  const map = new Map(Object.entries(init))
  return {
    getItem: (k: string) => map.get(k) ?? null,
    setItem: (k: string, v: string) => void map.set(k, v),
    removeItem: (k: string) => void map.delete(k),
    clear: () => map.clear(),
    key: (i: number) => [...map.keys()][i] ?? null,
    get length() { return map.size },
  }
}

export function fullStorage(init: Record<string, string> = {}): Storage {
  const s = mem(init)
  s.setItem = () => { throw new Error('QuotaExceededError') }
  return s
}
