import { addMonths, parseIsoDate, type IsoDate } from './plain-date'

export interface EscalaEntry {
  mesesDesde: number
  dias: number
}

export type BalanceResult =
  | { kind: 'sin_escala' }
  | { kind: 'sin_saldo'; meses: number }
  | { kind: 'saldo'; meses: number; periodoInicio: IsoDate; diasCorrespondientes: number }

/** Meses completos de servicio; un 29 de febrero cumple el 28 en años no bisiestos. */
export function serviceMonths(ingreso: IsoDate, today: IsoDate): number {
  if (ingreso > today) return 0
  const from = parseIsoDate(ingreso)
  const to = parseIsoDate(today)
  let months = (to.year - from.year) * 12 + (to.month - from.month)
  while (months > 0 && addMonths(ingreso, months) > today) months--
  return months
}

/**
 * Saldo de vacaciones del año de servicio en curso: empieza en el último aniversario del ingreso
 * y solo existe si ya se cumplió el primer tramo de la escala (12 meses).
 */
export function computeBalance(ingreso: IsoDate, today: IsoDate, escala: readonly EscalaEntry[]): BalanceResult {
  if (escala.length === 0) return { kind: 'sin_escala' }
  const meses = serviceMonths(ingreso, today)
  const applicable = escala.filter((entry) => entry.mesesDesde <= meses)
  if (applicable.length === 0) return { kind: 'sin_saldo', meses }
  const tramo = applicable.reduce((best, entry) => (entry.mesesDesde > best.mesesDesde ? entry : best))
  return {
    kind: 'saldo',
    meses,
    periodoInicio: addMonths(ingreso, Math.floor(meses / 12) * 12),
    diasCorrespondientes: tramo.dias,
  }
}
