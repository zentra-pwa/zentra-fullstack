// Fechas de calendario como texto 'YYYY-MM-DD'. Evita errores de zona horaria al comparar días.

export type IsoDate = string

const ISO_DATE = /^(\d{4})-(\d{2})-(\d{2})$/

export function parseIsoDate(value: IsoDate): { year: number; month: number; day: number } {
  const match = ISO_DATE.exec(value)
  if (!match) throw new Error(`Fecha ISO inválida: ${value}`)
  return { year: Number(match[1]), month: Number(match[2]), day: Number(match[3]) }
}

export function formatIsoDate(year: number, month: number, day: number): IsoDate {
  return `${String(year).padStart(4, '0')}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`
}

export function daysInMonth(year: number, month: number): number {
  return new Date(Date.UTC(year, month, 0)).getUTCDate()
}

/** Suma meses; si el día no existe en el mes destino usa su último día (29 feb → 28 feb). */
export function addMonths(date: IsoDate, months: number): IsoDate {
  const { year, month, day } = parseIsoDate(date)
  const total = year * 12 + (month - 1) + months
  const targetYear = Math.floor(total / 12)
  const targetMonth = (total % 12) + 1
  return formatIsoDate(targetYear, targetMonth, Math.min(day, daysInMonth(targetYear, targetMonth)))
}

/** Fecha de hoy en la zona horaria indicada (la de la organización). */
export function todayInTimeZone(now: Date, timeZone: string): IsoDate {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(now)
}

/** Fecha real del calendario (rechaza 2026-02-30). */
export function isRealDate(date: IsoDate): boolean {
  const match = ISO_DATE.exec(date)
  if (!match) return false
  const { year, month, day } = parseIsoDate(date)
  return month >= 1 && month <= 12 && day >= 1 && day <= daysInMonth(year, month)
}
