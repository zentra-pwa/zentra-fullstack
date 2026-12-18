import ExcelJS from 'exceljs'
import {
  DATA_SHEET,
  IMPORT_COLUMNS,
  INSTRUCTIONS_SHEET,
  MAX_IMPORT_ROWS,
  TEMPLATE_SUBJECT,
  TEMPLATE_VERSION,
} from './import-columns'

const REQUIRED_FILL = 'FF1F3864'
const OPTIONAL_FILL = 'FFD9E2F3'

function buildWorkbook(): ExcelJS.Workbook {
  const workbook = new ExcelJS.Workbook()
  workbook.subject = TEMPLATE_SUBJECT
  workbook.creator = 'Zentra'

  const data = workbook.addWorksheet(DATA_SHEET, { views: [{ state: 'frozen', ySplit: 1 }] })
  const lastRow = MAX_IMPORT_ROWS + 1

  IMPORT_COLUMNS.forEach((column, index) => {
    const sheetColumn = data.getColumn(index + 1)
    sheetColumn.width = Math.max(column.key.length + 4, 18)
    if (column.key === 'documento_identidad') sheetColumn.numFmt = '@'
    if (column.kind === 'date') sheetColumn.numFmt = 'dd/mm/yyyy'

    const header = data.getCell(1, index + 1)
    header.value = column.key
    header.note = column.note
    header.font = { bold: true, color: { argb: column.required ? 'FFFFFFFF' : 'FF000000' } }
    header.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: column.required ? REQUIRED_FILL : OPTIONAL_FILL } }
  })

  const remotoColumn = IMPORT_COLUMNS.findIndex((column) => column.key === 'remoto') + 1
  for (let row = 2; row <= lastRow; row++) {
    data.getCell(row, remotoColumn).dataValidation = {
      type: 'list',
      allowBlank: true,
      formulae: ['"Sí,No"'],
    }
  }

  const help = workbook.addWorksheet(INSTRUCTIONS_SHEET)
  help.getColumn(1).width = 24
  help.getColumn(2).width = 14
  help.getColumn(3).width = 70
  help.getColumn(4).width = 28
  help.getCell('A1').value = 'Plantilla de alta masiva de empleados'
  help.getCell('A1').font = { bold: true, size: 14 }
  help.getCell('A2').value = `Versión de la plantilla: ${TEMPLATE_VERSION}`
  help.getCell('A3').value =
    `Llena la hoja «${DATA_SHEET}» sin cambiar las cabeceras. Máximo ${MAX_IMPORT_ROWS} empleados por archivo. ` +
    'Las cabeceras oscuras son obligatorias y las claras opcionales. No uses fórmulas.'

  const headerRow = help.getRow(5)
  ;['Campo', 'Obligatorio', 'Descripción', 'Ejemplo'].forEach((title, i) => {
    const cell = headerRow.getCell(i + 1)
    cell.value = title
    cell.font = { bold: true }
  })
  IMPORT_COLUMNS.forEach((column, i) => {
    const row = help.getRow(6 + i)
    row.getCell(1).value = column.key
    row.getCell(2).value = column.required ? 'Sí' : 'No'
    row.getCell(3).value = column.note
    const example = row.getCell(4)
    example.value = column.example
    if (column.example instanceof Date) example.numFmt = 'dd/mm/yyyy'
    if (column.key === 'documento_identidad') example.numFmt = '@'
  })

  return workbook
}

let cached: Promise<Buffer> | undefined

/** La plantilla es constante: se genera una vez y se reutiliza el mismo Buffer. */
export function getTemplateBuffer(): Promise<Buffer> {
  cached ??= buildWorkbook().xlsx.writeBuffer().then((data) => Buffer.from(data as ArrayBuffer))
  return cached
}
