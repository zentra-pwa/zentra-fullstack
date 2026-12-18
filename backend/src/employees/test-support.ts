import ExcelJS from 'exceljs'
import { isCedulaCheckDigitValid } from './cedula'
import { COLUMN_KEYS, DATA_SHEET } from './import-columns'
import { getTemplateBuffer } from './template'
import type { EmployeeImportService } from './employee-import.types'

/** Servicio inerte para pruebas que arman la app pero no usan la importación. */
export function emptyEmployeeImportService(): EmployeeImportService {
  return {
    getTemplate: async () => Buffer.alloc(0),
    validate: async () => { throw new Error('no esperado') },
    confirm: async () => { throw new Error('no esperado') },
  }
}

export type Cell = string | number | Date | { formula: string; result?: number } | null

/** Cédula distinta por n y con dígito verificador válido. */
export function makeCedula(n: number): string {
  const base = String(1_000_000_000 + n)
  return `${base}${[0, 1, 2, 3, 4, 5, 6, 7, 8, 9].find((d) => isCedulaCheckDigitValid(`${base}${d}`))}`
}

export function validRow(n: number): Record<string, Cell> {
  return {
    nombres: 'María',
    apellidos: 'Pérez',
    correo: `maria${n}@empresa.com`,
    documento_identidad: makeCedula(n),
    departamento: 'Tecnología',
    cargo: 'Analista',
    fecha_ingreso: new Date(Date.UTC(2024, 0, 15)),
  }
}

export async function build(
  rows: Record<string, Cell>[],
  edit?: (workbook: ExcelJS.Workbook, sheet: ExcelJS.Worksheet) => void,
): Promise<Buffer> {
  const workbook = new ExcelJS.Workbook()
  await workbook.xlsx.load((await getTemplateBuffer()) as unknown as ArrayBuffer)
  const sheet = workbook.getWorksheet(DATA_SHEET)!
  rows.forEach((row, index) => {
    COLUMN_KEYS.forEach((key, col) => {
      const value = row[key]
      if (value !== undefined && value !== null) sheet.getCell(index + 2, col + 1).value = value as ExcelJS.CellValue
    })
  })
  edit?.(workbook, sheet)
  return Buffer.from((await workbook.xlsx.writeBuffer()) as ArrayBuffer)
}
