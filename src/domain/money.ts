export type Currency = 'PEN' | 'USD'

/** Texto del usuario a céntimos; null si no es un monto positivo con hasta 2 decimales. */
export function parseAmount(input: string): number | null {
  const match = /^(\d{1,9})(?:[.,](\d{1,2}))?$/.exec(input.trim())
  if (!match) return null
  const cents = Number(match[1]) * 100 + Number((match[2] ?? '').padEnd(2, '0'))
  return cents > 0 ? cents : null
}

export function toPenCents(amountCents: number, currency: Currency, rate: number | null): number {
  return currency === 'PEN' ? amountCents : Math.round(amountCents * (rate ?? 0))
}

export function formatPen(cents: number): string {
  const sign = cents < 0 ? '-' : ''
  const [whole, decimals] = (Math.abs(cents) / 100).toFixed(2).split('.')
  return `${sign}S/ ${whole!.replace(/\B(?=(\d{3})+(?!\d))/g, ',')}.${decimals}`
}

export function parseRate(input: string): number | null {
  const raw = input.trim().replace(',', '.')
  return /^\d+(\.\d{1,4})?$/.test(raw) && Number(raw) > 0 ? Number(raw) : null
}

/** El monto tras tocar una tecla del teclado numérico: un dígito, '.' o 'back'. */
export function pressKey(value: string, key: string): string {
  if (key === 'back') return value.slice(0, -1)
  const [whole = '', decimals] = value.split(/[.,]/)
  if (key === '.') return decimals === undefined ? `${whole || '0'}.` : value
  if (decimals !== undefined) return decimals.length < 2 ? value + key : value
  if (value === '0') return key
  return whole.length < 9 ? value + key : value
}
