import ExcelJS from 'exceljs'
import {
  COLUMN_KEYS,
  DATA_SHEET,
  MAX_FILE_BYTES,
  MAX_IMPORT_ROWS,
  TEMPLATE_SUBJECT,
  TEMPLATE_VERSION,
  type ColumnKey,
} from './import-columns'
import { formatIsoDate, type IsoDate } from './plain-date'
import { assertZipIsSafe, ZipGuardError } from './zip-guard'

export type RawValue = string | number | boolean | null | { date: IsoDate }

export interface RawRow {
  /** Número de fila tal como lo ve la persona en Excel (la cabecera es la 1). */
  rowNumber: number
  values: Record<ColumnKey, RawValue>
}

export interface CellIssue {
  rowNumber: number
  column: ColumnKey
  message: string
}

export interface ReadResult {
  rows: RawRow[]
  cellIssues: CellIssue[]
}

/** Problema del archivo en conjunto (no de una fila). El mensaje es apto para mostrarse a RR. HH. */
export class ImportFileError extends Error {}

const SUBJECT_PREFIX = 'zentra-plantilla-empleados-v'
const MAX_SHEET_ROWS = 5000
const SIGNATURE = Buffer.from([0x50, 0x4b, 0x03, 0x04])

function readCellValue(cell: ExcelJS.Cell): RawValue | { issue: string } {
  const raw = cell.value as unknown
  if (raw === null || raw === undefined) return null
  if (raw instanceof Date) {
    return { date: formatIsoDate(raw.getUTCFullYear(), raw.getUTCMonth() + 1, raw.getUTCDate()) }
  }
  if (typeof raw === 'object') {
    const object = raw as Record<string, unknown>
    if ('formula' in object || 'sharedFormula' in object) {
      return { issue: 'contiene una fórmula; escribe el valor directamente' }
    }
    if ('error' in object) return { issue: 'contiene un error de Excel' }
    if (Array.isArray(object.richText)) {
      const text = (object.richText as { text: string }[]).map((part) => part.text).join('').trim()
      return text === '' ? null : text
    }
    if (typeof object.text === 'string') return object.text.trim() === '' ? null : object.text.trim()
    return { issue: 'tiene un formato no admitido' }
  }
  if (typeof raw === 'string') return raw.trim() === '' ? null : raw.trim()
  return raw as number | boolean
}

function describeHeaderMismatch(found: string[]): string {
  const missing = COLUMN_KEYS.filter((key) => !found.includes(key))
  const extra = found.filter((name) => name !== '' && !(COLUMN_KEYS as readonly string[]).includes(name))
  const parts: string[] = []
  if (missing.length > 0) parts.push(`faltan: ${missing.join(', ')}`)
  if (extra.length > 0) parts.push(`sobran: ${extra.join(', ')}`)
  if (parts.length === 0) parts.push('el orden de las columnas no coincide')
  return `Las cabeceras no coinciden con la plantilla (${parts.join('; ')}). Descarga la plantilla y no cambies la fila 1.`
}

export async function readEmployeesWorkbook(buffer: Buffer): Promise<ReadResult> {
  if (buffer.length === 0) throw new ImportFileError('El archivo está vacío.')
  if (buffer.length > MAX_FILE_BYTES) throw new ImportFileError('El archivo supera el tamaño máximo de 1 MB.')
  if (!buffer.subarray(0, 4).equals(SIGNATURE)) {
    throw new ImportFileError('El archivo no es un .xlsx válido. Usa la plantilla en formato .xlsx.')
  }

  try {
    assertZipIsSafe(buffer)
  } catch (error) {
    if (error instanceof ZipGuardError) throw new ImportFileError(error.message)
    throw error
  }

  const workbook = new ExcelJS.Workbook()
  try {
    await workbook.xlsx.load(buffer as unknown as ArrayBuffer)
  } catch {
    throw new ImportFileError('No se pudo leer el archivo. Verifica que sea un .xlsx válido.')
  }

  if (workbook.subject !== TEMPLATE_SUBJECT) {
    const found = workbook.subject?.startsWith(SUBJECT_PREFIX) ? workbook.subject.slice(SUBJECT_PREFIX.length) : undefined
    throw new ImportFileError(
      found
        ? `La plantilla es de la versión ${found} y se espera la versión ${TEMPLATE_VERSION}. Descarga la plantilla actual.`
        : 'El archivo no parece ser la plantilla de Zentra. Descárgala y vuelve a llenarla.',
    )
  }

  const sheet = workbook.getWorksheet(DATA_SHEET)
  if (!sheet) throw new ImportFileError(`No se encontró la hoja «${DATA_SHEET}».`)
  if (sheet.rowCount > MAX_SHEET_ROWS || sheet.columnCount > COLUMN_KEYS.length + 10) {
    throw new ImportFileError('La hoja tiene un tamaño fuera de lo esperado. Usa la plantilla sin agregar filas ni columnas extra.')
  }

  const headers = COLUMN_KEYS.map((_, index) => {
    const value = readCellValue(sheet.getCell(1, index + 1))
    return typeof value === 'string' ? value : ''
  })
  const extraHeaders: string[] = []
  for (let col = COLUMN_KEYS.length + 1; col <= sheet.columnCount; col++) {
    const value = readCellValue(sheet.getCell(1, col))
    if (typeof value === 'string') extraHeaders.push(value)
  }
  if (COLUMN_KEYS.some((key, index) => headers[index] !== key) || extraHeaders.length > 0) {
    throw new ImportFileError(describeHeaderMismatch([...headers, ...extraHeaders]))
  }

  const rows: RawRow[] = []
  const cellIssues: CellIssue[] = []
  for (let rowNumber = 2; rowNumber <= sheet.rowCount; rowNumber++) {
    const values = {} as Record<ColumnKey, RawValue>
    const rowIssues: CellIssue[] = []
    let empty = true

    COLUMN_KEYS.forEach((key, index) => {
      const value = readCellValue(sheet.getCell(rowNumber, index + 1))
      if (value !== null && typeof value === 'object' && 'issue' in value) {
        rowIssues.push({ rowNumber, column: key, message: value.issue })
        values[key] = null
        empty = false
        return
      }
      values[key] = value as RawValue
      if (value !== null) empty = false
    })

    if (empty) continue
    if (rows.length >= MAX_IMPORT_ROWS) {
      throw new ImportFileError(`El archivo tiene más de ${MAX_IMPORT_ROWS} empleados. Divídelo en varios archivos.`)
    }
    rows.push({ rowNumber, values })
    cellIssues.push(...rowIssues)
  }

  if (rows.length === 0) throw new ImportFileError('El archivo no tiene empleados para importar.')
  return { rows, cellIssues }
}
