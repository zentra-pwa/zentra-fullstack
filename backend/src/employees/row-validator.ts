import { emailSchema } from '../schemas/email.schema'
import { isCedulaCheckDigitValid, normalizeCedula } from './cedula'
import { getColumn, type ColumnKey } from './import-columns'
import type { ImportIssue, ParsedRow } from './employee-import.types'
import { addMonths, type IsoDate } from './plain-date'
import type { CellIssue, RawRow, RawValue } from './xlsx-reader'

const PHONE = /^\+?[0-9][0-9 ()\-.]*$/
const STARTS_WITH_LETTER = /^\p{L}/u
const MIN_AGE_YEARS = 18

export interface RowsValidation {
  parsed: ParsedRow[]
  issues: ImportIssue[]
}

function error(rowNumber: number, column: ColumnKey | null, message: string): ImportIssue {
  return { severity: 'error', rowNumber, column, message }
}

function aviso(rowNumber: number, column: ColumnKey | null, message: string): ImportIssue {
  return { severity: 'aviso', rowNumber, column, message }
}

function foldYesNo(value: string): string {
  return value.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase()
}

/** Valida el formato de cada fila sin consultar la base ni depender de "hoy". */
export function validateRows(rows: readonly RawRow[], cellIssues: readonly CellIssue[]): RowsValidation {
  const issues: ImportIssue[] = cellIssues.map((issue) =>
    error(issue.rowNumber, issue.column, `${issue.message}.`),
  )
  const cellIssueRows = new Set(cellIssues.map((issue) => issue.rowNumber))
  const parsed: ParsedRow[] = []
  const firstRowByEmail = new Map<string, number>()
  const firstRowByDocument = new Map<string, number>()

  for (const row of rows) {
    const rowIssues: ImportIssue[] = []
    const fail = (column: ColumnKey, message: string) => rowIssues.push(error(row.rowNumber, column, message))

    const text = (key: ColumnKey): string | null => {
      const value: RawValue = row.values[key]
      const column = getColumn(key)
      if (value === null) {
        if (column.required) fail(key, 'es obligatorio.')
        return null
      }
      if (typeof value === 'number' && key === 'telefono') return String(value)
      if (typeof value !== 'string') {
        fail(key, key === 'documento_identidad'
          ? 'debe escribirse como texto (la columna de la plantilla ya viene en formato Texto).'
          : 'debe ser texto.')
        return null
      }
      if (column.maxLength !== undefined && value.length > column.maxLength) {
        fail(key, `no puede superar ${column.maxLength} caracteres (tiene ${value.length}).`)
        return null
      }
      return value
    }

    const date = (key: ColumnKey): IsoDate | null => {
      const value = row.values[key]
      if (value === null) {
        if (getColumn(key).required) fail(key, 'es obligatorio.')
        return null
      }
      if (typeof value === 'object') return value.date
      fail(key, 'debe ser una fecha de Excel, no texto ni número.')
      return null
    }

    const nombres = text('nombres')
    const apellidos = text('apellidos')
    for (const [key, value] of [['nombres', nombres], ['apellidos', apellidos]] as const) {
      if (value !== null && !STARTS_WITH_LETTER.test(value)) fail(key, 'debe empezar con una letra.')
    }

    let correo: string | null = null
    const rawCorreo = text('correo')
    if (rawCorreo !== null) {
      const result = emailSchema.safeParse(rawCorreo)
      if (result.success) correo = result.data
      else fail('correo', 'no es un correo válido.')
    }

    let documento: string | null = null
    const rawDocumento = text('documento_identidad')
    if (rawDocumento !== null) {
      documento = normalizeCedula(rawDocumento) ?? null
      if (documento === null) fail('documento_identidad', 'no es una cédula válida: deben ser 11 dígitos, con o sin guiones (ej. 402-3071253-7).')
      else if (!isCedulaCheckDigitValid(documento)) {
        rowIssues.push(aviso(
          row.rowNumber,
          'documento_identidad',
          'el dígito verificador no coincide; revisa que la cédula esté bien escrita. No bloquea la importación.',
        ))
      }
    }

    const departamento = text('departamento')
    const cargo = text('cargo')
    const fechaIngreso = date('fecha_ingreso')
    const jornada = text('jornada')
    const ubicacion = text('ubicacion')

    let remoto = false
    const rawRemoto = row.values.remoto
    if (rawRemoto !== null) {
      const folded = typeof rawRemoto === 'string' ? foldYesNo(rawRemoto) : ''
      if (folded === 'si') remoto = true
      else if (folded !== 'no') fail('remoto', 'debe ser Sí o No.')
    }

    const telefono = text('telefono')
    if (telefono !== null && !PHONE.test(telefono)) fail('telefono', 'solo admite números, espacios, paréntesis, guiones, puntos y un + inicial.')
    const direccion = text('direccion')
    const fechaNacimiento = date('fecha_nacimiento')

    let diasDisfrutados = 0
    const rawDias = row.values.dias_disfrutados
    if (rawDias !== null) {
      if (typeof rawDias === 'number' && Number.isInteger(rawDias) && rawDias >= 0) diasDisfrutados = rawDias
      else fail('dias_disfrutados', 'debe ser un número entero de 0 o más.')
    }

    // Duplicados dentro del mismo archivo: queda válida la primera aparición.
    if (correo !== null) {
      const first = firstRowByEmail.get(correo)
      if (first === undefined) firstRowByEmail.set(correo, row.rowNumber)
      else fail('correo', `está repetido en el archivo (también en la fila ${first}).`)
    }
    if (documento !== null) {
      const first = firstRowByDocument.get(documento)
      if (first === undefined) firstRowByDocument.set(documento, row.rowNumber)
      else fail('documento_identidad', `está repetida en el archivo (también en la fila ${first}).`)
    }

    issues.push(...rowIssues)
    const hasError = rowIssues.some((issue) => issue.severity === 'error') || cellIssueRows.has(row.rowNumber)
    if (hasError) continue

    parsed.push({
      rowNumber: row.rowNumber,
      nombres: nombres!,
      apellidos: apellidos!,
      correo: correo!,
      documentoIdentidad: documento!,
      departamento: departamento!,
      cargo: cargo!,
      fechaIngreso: fechaIngreso!,
      jornada,
      remoto,
      ubicacion,
      telefono,
      direccion,
      fechaNacimiento,
      diasDisfrutados,
    })
  }

  return { parsed, issues }
}

/** Reglas de fecha que dependen de "hoy" en la zona horaria de la organización. */
export function validateDates(row: ParsedRow, today: IsoDate): ImportIssue[] {
  const issues: ImportIssue[] = []
  if (row.fechaIngreso > today) {
    issues.push(error(row.rowNumber, 'fecha_ingreso', 'no puede ser futura: solo se importan empleados actuales.'))
  }
  if (row.fechaNacimiento !== null) {
    if (row.fechaNacimiento > today || addMonths(row.fechaNacimiento, MIN_AGE_YEARS * 12) > today) {
      issues.push(error(row.rowNumber, 'fecha_nacimiento', `el empleado debe tener ${MIN_AGE_YEARS} años o más.`))
    }
  }
  return issues
}
