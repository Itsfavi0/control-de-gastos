import type { ISODate } from './dates'
import type { Currency } from './money'

export type { Currency, ISODate }

export const METHODS = [
  { id: 'efectivo', name: 'Efectivo' },
  { id: 'debito', name: 'Débito' },
  { id: 'qr', name: 'QR/transferencia' },
  { id: 'credito', name: 'Crédito' },
] as const

export type PaymentMethod = (typeof METHODS)[number]['id']

export interface Expense {
  id: string
  amountCents: number
  currency: Currency
  rate: number | null
  categoryId: string
  method: PaymentMethod
  date: ISODate
  note: string
  createdAt: ISODate
}

export interface Category {
  id: string
  name: string
  hidden: boolean
}

export interface AppData {
  version: 1
  expenses: Expense[]
  categories: Category[]
  paydays: ISODate[]
  usdRate: number | null
  limitCents: number | null
  lastMethod: PaymentMethod
  lastBackupAt: ISODate | null
}

export function defaultData(): AppData {
  return {
    version: 1,
    expenses: [],
    categories: ['Comida', 'Transporte', 'Casa', 'Salidas', 'Salud', 'Otros']
      .map((name) => ({ id: name.toLowerCase(), name, hidden: false })),
    paydays: [],
    usdRate: null,
    limitCents: null,
    lastMethod: 'efectivo',
    lastBackupAt: null,
  }
}

type Obj = Record<string, unknown>
const isObj = (x: unknown): x is Obj => typeof x === 'object' && x !== null && !Array.isArray(x)
const isText = (x: unknown): x is string => typeof x === 'string'
const isDate = (x: unknown) => isText(x) && /^\d{4}-\d{2}-\d{2}$/.test(x)
const isPositive = (x: unknown) => typeof x === 'number' && Number.isFinite(x) && x > 0
const isCents = (x: unknown) => Number.isInteger(x) && (x as number) > 0
const isMethod = (x: unknown) => METHODS.some((m) => m.id === x)

function isExpense(x: unknown): boolean {
  return isObj(x) && isText(x.id) && isCents(x.amountCents) && isText(x.categoryId) && isMethod(x.method)
    && isDate(x.date) && isText(x.note) && isDate(x.createdAt)
    && ((x.currency === 'PEN' && x.rate === null) || (x.currency === 'USD' && isPositive(x.rate)))
}

const isCategory = (x: unknown) => isObj(x) && isText(x.id) && isText(x.name) && typeof x.hidden === 'boolean'

export function isAppData(x: unknown): x is AppData {
  return isObj(x) && x.version === 1
    && Array.isArray(x.expenses) && x.expenses.every(isExpense)
    && Array.isArray(x.categories) && x.categories.every(isCategory)
    && Array.isArray(x.paydays) && x.paydays.every(isDate)
    && (x.usdRate === null || isPositive(x.usdRate))
    && (x.limitCents === null || isCents(x.limitCents))
    && isMethod(x.lastMethod)
    && (x.lastBackupAt === null || isDate(x.lastBackupAt))
}
