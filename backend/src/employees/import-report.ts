import { COLUMN_KEYS } from './import-columns'
import type { ImportIssue } from './employee-import.types'

export const MAX_REPORT_ENTRIES = 100

export interface ReportEntry {
  fila: number | null
  columna: string | null
  mensaje: string
}

export interface ImportReport {
  listo: boolean
  resumen: {
    filas: number
    empleadosListos: number
    totalErrores: number
    totalAvisos: number
  }
  /** Problemas del archivo completo (no de una fila). */
  erroresArchivo: string[]
  /** Hasta MAX_REPORT_ENTRIES; el total real está en `resumen`. */
  errores: ReportEntry[]
  avisos: ReportEntry[]
}

function describe(issue: ImportIssue): ReportEntry {
  const where = [
    issue.rowNumber === null ? null : `Fila ${issue.rowNumber}`,
    issue.column === null ? null : `columna «${issue.column}»`,
  ].filter(Boolean).join(', ')
  return {
    fila: issue.rowNumber,
    columna: issue.column,
    mensaje: where === '' ? issue.message : `${where}: ${issue.message}`,
  }
}

function byPosition(a: ImportIssue, b: ImportIssue): number {
  return (a.rowNumber ?? 0) - (b.rowNumber ?? 0)
    || (a.column === null ? -1 : COLUMN_KEYS.indexOf(a.column)) - (b.column === null ? -1 : COLUMN_KEYS.indexOf(b.column))
}

export function buildReport(input: {
  totalRows: number
  readyCount: number
  fileErrors: readonly string[]
  issues: readonly ImportIssue[]
}): ImportReport {
  const errors = input.issues.filter((issue) => issue.severity === 'error').sort(byPosition)
  const avisos = input.issues.filter((issue) => issue.severity === 'aviso').sort(byPosition)
  return {
    listo: input.fileErrors.length === 0 && errors.length === 0,
    resumen: {
      filas: input.totalRows,
      empleadosListos: input.readyCount,
      totalErrores: errors.length + input.fileErrors.length,
      totalAvisos: avisos.length,
    },
    erroresArchivo: [...input.fileErrors],
    errores: errors.slice(0, MAX_REPORT_ENTRIES).map(describe),
    avisos: avisos.slice(0, MAX_REPORT_ENTRIES).map(describe),
  }
}
