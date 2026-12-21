import assert from 'node:assert/strict'
import test from 'node:test'
import ExcelJS from 'exceljs'
import { COLUMN_KEYS, DATA_SHEET, IMPORT_COLUMNS, INSTRUCTIONS_SHEET, TEMPLATE_SUBJECT } from './import-columns'
import { getTemplateBuffer } from './template'

async function loadTemplate(): Promise<ExcelJS.Workbook> {
  const workbook = new ExcelJS.Workbook()
  await workbook.xlsx.load((await getTemplateBuffer()) as unknown as ArrayBuffer)
  return workbook
}

test('las cabeceras de la plantilla son exactamente las columnas definidas', async () => {
  const sheet = (await loadTemplate()).getWorksheet(DATA_SHEET)!
  const headers = COLUMN_KEYS.map((_, i) => sheet.getCell(1, i + 1).value)
  assert.deepEqual(headers, [...COLUMN_KEYS])
  assert.equal(sheet.getCell(1, COLUMN_KEYS.length + 1).value, null)
})

test('la plantilla lleva la versión y la hoja de instrucciones con todos los campos', async () => {
  const workbook = await loadTemplate()
  assert.equal(workbook.subject, TEMPLATE_SUBJECT)
  const help = workbook.getWorksheet(INSTRUCTIONS_SHEET)!
  const documented = IMPORT_COLUMNS.map((_, i) => help.getCell(6 + i, 1).value)
  assert.deepEqual(documented, [...COLUMN_KEYS])
})

test('las obligatorias van en color oscuro, las opcionales en claro, y cada cabecera tiene nota', async () => {
  const sheet = (await loadTemplate()).getWorksheet(DATA_SHEET)!
  IMPORT_COLUMNS.forEach((column, i) => {
    const cell = sheet.getCell(1, i + 1)
    const fill = cell.fill as ExcelJS.FillPattern
    assert.equal(fill.fgColor?.argb, column.required ? 'FF1F3864' : 'FFD9E2F3', column.key)
    assert.ok(cell.note, `nota de ${column.key}`)
  })
})

test('la cédula se formatea como Texto, remoto es una lista Sí/No y las fechas llevan formato', async () => {
  const sheet = (await loadTemplate()).getWorksheet(DATA_SHEET)!
  const col = (key: (typeof COLUMN_KEYS)[number]) => COLUMN_KEYS.indexOf(key) + 1
  assert.equal(sheet.getColumn(col('documento_identidad')).numFmt, '@')
  assert.equal(sheet.getColumn(col('fecha_ingreso')).numFmt, 'dd/mm/yyyy')
  assert.equal(sheet.getCell(2, col('remoto')).dataValidation?.type, 'list')
})

test('la plantilla se genera una sola vez', async () => {
  assert.equal(await getTemplateBuffer(), await getTemplateBuffer())
})
