import type { ISODate } from './dates'
import type { Currency } from './money'

export type { Currency, ISODate }

export type AccountKind = 'efectivo' | 'debito' | 'credito'
export const KINDS: { id: AccountKind; name: string }[] = [
  { id: 'efectivo', name: 'Efectivo' },
  { id: 'debito', name: 'Débito' },
  { id: 'credito', name: 'Crédito' },
]

export interface Account {
  id: string
  name: string
  kind: AccountKind
  /** Saldo antes de todo lo anotado; null = aún no se ha dicho cuánto hay. */
  openingCents: number | null
}

interface Money {
  id: string
  amountCents: number
  currency: Currency
  rate: number | null
  accountId: string
  date: ISODate
  note: string
  createdAt: ISODate
}

export interface Expense extends Money {
  categoryId: string
  /** El pago fijo y el mes que este gasto saldó. */
  bill?: { id: string; month: string }
}

export interface Income extends Money {
  salary: boolean
}

/** Dinero que pasa de una cuenta a otra, en soles. */
export interface Transfer {
  id: string
  amountCents: number
  fromId: string
  toId: string
  date: ISODate
  note: string
  createdAt: ISODate
}

/** Un pago que se repite cada mes. Nunca se anota solo: se confirma. */
export interface Bill {
  id: string
  name: string
  amountCents: number
  day: number
  categoryId: string
  accountId: string
  /** Primer mes (YYYY-MM) que se cobra. */
  since: string
  /** Último mes (YYYY-MM) pagado u omitido. */
  lastPaid: string | null
}

export interface Category {
  id: string
  name: string
  hidden: boolean
}

export interface AppData {
  version: 2
  expenses: Expense[]
  incomes: Income[]
  transfers: Transfer[]
  accounts: Account[]
  bills: Bill[]
  categories: Category[]
  paydays: ISODate[]
  usdRate: number | null
  limitCents: number | null
  lastAccountId: string
  lastBackupAt: ISODate | null
}

export function defaultData(): AppData {
  return {
    version: 2,
    expenses: [],
    incomes: [],
    transfers: [],
    accounts: [
      { id: 'efectivo', name: 'Efectivo', kind: 'efectivo', openingCents: null },
      { id: 'debito', name: 'Débito', kind: 'debito', openingCents: null },
      { id: 'credito', name: 'Tarjeta de crédito', kind: 'credito', openingCents: null },
    ],
    bills: [],
    categories: ['Comida', 'Transporte', 'Casa', 'Salidas', 'Salud', 'Otros']
      .map((name) => ({ id: name.toLowerCase(), name, hidden: false })),
    paydays: [],
    usdRate: null,
    limitCents: null,
    lastAccountId: 'efectivo',
    lastBackupAt: null,
  }
}

type Obj = Record<string, unknown>
export const isObj = (x: unknown): x is Obj => typeof x === 'object' && x !== null && !Array.isArray(x)
const isText = (x: unknown): x is string => typeof x === 'string'
const isDate = (x: unknown) => isText(x) && /^\d{4}-\d{2}-\d{2}$/.test(x)
const isPositive = (x: unknown) => typeof x === 'number' && Number.isFinite(x) && x > 0
const isCents = (x: unknown) => Number.isInteger(x) && (x as number) > 0
const listOf = (x: unknown, ok: (item: Obj) => boolean) => Array.isArray(x) && x.every((i) => isObj(i) && ok(i))

const isDated = (x: Obj) => isText(x.id) && isCents(x.amountCents) && isDate(x.date) && isText(x.note)
  && isDate(x.createdAt)
const isMoney = (x: Obj) => isDated(x) && isText(x.accountId)
  && ((x.currency === 'PEN' && x.rate === null) || (x.currency === 'USD' && isPositive(x.rate)))

export function isAppData(x: unknown): x is AppData {
  return isObj(x) && x.version === 2
    && listOf(x.expenses, (e) => isMoney(e) && isText(e.categoryId))
    && listOf(x.incomes, (e) => isMoney(e) && typeof e.salary === 'boolean')
    && listOf(x.transfers, (t) => isDated(t) && isText(t.fromId) && isText(t.toId))
    && listOf(x.accounts, (a) => isText(a.id) && isText(a.name) && KINDS.some((k) => k.id === a.kind)
      && (a.openingCents === null || Number.isInteger(a.openingCents)))
    && listOf(x.bills, (b) => isText(b.id) && isText(b.name) && isCents(b.amountCents) && Number.isInteger(b.day)
      && isText(b.categoryId) && isText(b.accountId) && isText(b.since) && (b.lastPaid === null || isText(b.lastPaid)))
    && listOf(x.categories, (c) => isText(c.id) && isText(c.name) && typeof c.hidden === 'boolean')
    && Array.isArray(x.paydays) && x.paydays.every(isDate)
    && (x.usdRate === null || isPositive(x.usdRate))
    && (x.limitCents === null || isCents(x.limitCents))
    && isText(x.lastAccountId)
    && (x.lastBackupAt === null || isDate(x.lastBackupAt))
}
