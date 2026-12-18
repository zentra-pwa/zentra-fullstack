import { resolveCatalogs } from './catalog-resolver'
import type {
  ExistingEmployees,
  ImportCatalogs,
  ImportIssue,
  ParsedRow,
  PlannedEmployee,
} from './employee-import.types'
import type { IsoDate } from './plain-date'
import { validateDates } from './row-validator'
import { computeBalance } from './vacation-balance'

export interface ImportPlan {
  planned: PlannedEmployee[]
  issues: ImportIssue[]
  fileErrors: string[]
}

/**
 * Segunda etapa de la validación: reglas que necesitan "hoy", los catálogos y los empleados existentes.
 * Es pura: la base solo se consulta antes de llamarla.
 */
export function planImport(
  parsed: readonly ParsedRow[],
  catalogs: ImportCatalogs,
  existing: ExistingEmployees,
  today: IsoDate,
): ImportPlan {
  const issues: ImportIssue[] = []
  const fileErrors = new Set<string>()
  const candidates: ParsedRow[] = []

  for (const row of parsed) {
    const rowIssues = validateDates(row, today)
    if (existing.correos.has(row.correo)) {
      rowIssues.push({ severity: 'error', rowNumber: row.rowNumber, column: 'correo', message: 'ya existe un empleado con este correo.' })
    }
    if (existing.documentos.has(row.documentoIdentidad)) {
      rowIssues.push({ severity: 'error', rowNumber: row.rowNumber, column: 'documento_identidad', message: 'ya existe un empleado con esta cédula.' })
    }
    issues.push(...rowIssues)
    if (!rowIssues.some((issue) => issue.severity === 'error')) candidates.push(row)
  }

  const resolution = resolveCatalogs(candidates, catalogs)
  issues.push(...resolution.issues)
  resolution.fileErrors.forEach((message) => fileErrors.add(message))

  const planned: PlannedEmployee[] = []
  for (const { row, cargoId, jornadaId, ubicacionId } of resolution.resolved) {
    const balance = computeBalance(row.fechaIngreso, today, catalogs.escala)

    if (balance.kind === 'sin_escala') {
      fileErrors.add('La escala de vacaciones está vacía. Configúrala antes de importar empleados.')
      continue
    }
    if (balance.kind === 'sin_saldo') {
      if (row.diasDisfrutados > 0) {
        issues.push({ severity: 'error', rowNumber: row.rowNumber, column: 'dias_disfrutados', message: 'el empleado tiene menos de 12 meses de servicio, así que aún no tiene vacaciones que disfrutar.' })
        continue
      }
      issues.push({ severity: 'aviso', rowNumber: row.rowNumber, column: 'fecha_ingreso', message: 'no se creó saldo de vacaciones porque tiene menos de 12 meses de servicio.' })
      planned.push({ row, cargoId, jornadaId, ubicacionId, saldo: null })
      continue
    }
    if (row.diasDisfrutados > balance.diasCorrespondientes) {
      issues.push({ severity: 'error', rowNumber: row.rowNumber, column: 'dias_disfrutados', message: `no puede ser mayor que los ${balance.diasCorrespondientes} días que le corresponden.` })
      continue
    }
    planned.push({
      row, cargoId, jornadaId, ubicacionId,
      saldo: { periodoInicio: balance.periodoInicio, diasCorrespondientes: balance.diasCorrespondientes, diasDisfrutados: row.diasDisfrutados },
    })
  }

  return { planned, issues, fileErrors: [...fileErrors] }
}
