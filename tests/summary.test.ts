import { expect, test } from 'vitest'
import { byCategory, limitStatus } from '../src/domain/summary'
import { defaultData } from '../src/domain/types'

const e = (categoryId: string, amountCents: number, usd = false) => ({ id: categoryId + amountCents, amountCents,
  currency: usd ? ('USD' as const) : ('PEN' as const), rate: usd ? 4 : null, categoryId, method: 'qr' as const,
  date: '2026-12-29', note: '', createdAt: '2026-12-29' })

test('tope', () => {
  expect(limitStatus(500, null)).toBeNull()
  expect(limitStatus(7999, 10000)).toEqual({ remainingCents: 2001, level: 'ok' })
  expect(limitStatus(8000, 10000)?.level).toBe('warn')
  expect(limitStatus(10000, 10000)?.level).toBe('over')
  expect(limitStatus(12000, 10000)?.remainingCents).toBe(-2000)
})
test('byCategory suma en soles y ordena de mayor a menor, sin ceros', () =>
  expect(byCategory([e('comida', 1000), e('casa', 500, true), e('comida', 200)], defaultData().categories))
    .toEqual([{ id: 'casa', name: 'Casa', cents: 2000 }, { id: 'comida', name: 'Comida', cents: 1200 }]))
