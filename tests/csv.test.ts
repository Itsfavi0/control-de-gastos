import { expect, test } from 'vitest'
import { defaultData } from '../src/domain/types'
import { toCsv } from '../src/storage/csv'

test('csv', () => {
  const out = toCsv({ ...defaultData(), expenses: [{ id: 'a', amountCents: 1000, currency: 'USD', rate: 3.5,
    categoryId: 'comida', accountId: 'debito', date: '2026-12-29', note: '=1+1, "cena"', createdAt: '2026-12-29' }] })
  expect(out.startsWith('\uFEFFfecha,tipo,monto,moneda,tipo_cambio,monto_soles,categoria,cuenta,nota')).toBe(true)
  expect(out).toContain('2026-12-29,gasto,10.00,USD,3.5,35.00,Comida,Débito,')
  expect(out).toContain(`"'=1+1, ""cena"""`)
})
