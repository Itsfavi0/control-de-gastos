import { defaultData, isAppData, isObj, type AppData } from './types'

/** La versión 1 guardaba "medio de pago"; cada medio pasa a ser una cuenta. */
const ACCOUNT_FOR: Record<string, string> = { efectivo: 'efectivo', debito: 'debito', qr: 'debito', credito: 'credito' }

/** Los datos en el formato actual, convirtiendo el anterior; null si no se reconocen. */
export function readData(x: unknown): AppData | null {
  if (isAppData(x)) return x
  if (!isObj(x) || x.version !== 1 || !Array.isArray(x.expenses) || !(String(x.lastMethod) in ACCOUNT_FOR)) return null
  if (!x.expenses.every((e) => isObj(e) && Object.hasOwn(ACCOUNT_FOR, String(e.method)))) return null
  const { lastMethod, expenses, ...rest } = x
  const next: unknown = {
    ...defaultData(),
    ...rest,
    version: 2,
    lastAccountId: ACCOUNT_FOR[String(lastMethod)],
    expenses: (expenses as Record<string, unknown>[]).map(({ method, ...e }) =>
      ({ ...e, accountId: ACCOUNT_FOR[String(method)] })),
  }
  return isAppData(next) ? next : null
}
