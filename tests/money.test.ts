import { expect, test } from 'vitest'
import { formatPen, parseAmount, toPenCents } from '../src/domain/money'

test('parseAmount', () => {
  expect(parseAmount('18')).toBe(1800)
  expect(parseAmount('18.5')).toBe(1850)
  expect(parseAmount('18,50')).toBe(1850)
  for (const bad of ['', '0', '-5', '1,240', '1.234', 'abc']) expect(parseAmount(bad)).toBeNull()
})
test('toPenCents', () => {
  expect(toPenCents(1000, 'PEN', null)).toBe(1000)
  expect(toPenCents(1000, 'USD', 3.755)).toBe(3755)
})
test('formatPen', () => expect(formatPen(124000)).toBe('S/ 1,240.00'))
