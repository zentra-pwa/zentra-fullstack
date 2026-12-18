import assert from 'node:assert/strict'
import test from 'node:test'
import ExcelJS from 'exceljs'
import { COLUMN_KEYS, DATA_SHEET, MAX_IMPORT_ROWS, TEMPLATE_SUBJECT } from './import-columns'
import { getTemplateBuffer } from './template'
import { ImportFileError, readEmployeesWorkbook } from './xlsx-reader'
import { buildZip } from './zip-fixtures'
import { MAX_UNCOMPRESSED_BYTES } from './zip-guard'

type Cell = string | number | Date | { formula: string; result?: number } | null

function validRow(n: number): Record<string, Cell> {
  return {
    nombres: 'María',
    apellidos: 'Pérez',
    correo: `maria${n}@empresa.com`,
    documento_identidad: '402-3071253-7',
    departamento: 'Tecnología',
    cargo: 'Analista',
    fecha_ingreso: new Date(Date.UTC(2024, 0, 15)),
  }
}

async function build(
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

const fileError = (pattern: RegExp) => (error: unknown) =>
  error instanceof ImportFileError && pattern.test(error.message)

test('lee un archivo válido con número de fila de Excel y fechas ISO', async () => {
  const { rows, cellIssues } = await readEmployeesWorkbook(await build([validRow(1), validRow(2)]))
  assert.deepEqual(cellIssues, [])
  assert.deepEqual(rows.map((row) => row.rowNumber), [2, 3])
  assert.equal(rows[0].values.nombres, 'María')
  assert.deepEqual(rows[0].values.fecha_ingreso, { date: '2024-01-15' })
  assert.equal(rows[0].values.jornada, null)
})

test('la plantilla generada, sin datos, se rechaza por no tener empleados', async () => {
  await assert.rejects(readEmployeesWorkbook(await getTemplateBuffer()), fileError(/no tiene empleados/))
})

test('rechaza archivo vacío, sin firma PK y no zip', async () => {
  await assert.rejects(readEmployeesWorkbook(Buffer.alloc(0)), fileError(/vacío/))
  await assert.rejects(readEmployeesWorkbook(Buffer.from('a,b,c\n1,2,3')), fileError(/no es un \.xlsx/))
  const fake = Buffer.concat([Buffer.from([0x50, 0x4b, 0x03, 0x04]), Buffer.from('basura')])
  await assert.rejects(readEmployeesWorkbook(fake), fileError(/\.xlsx válido/))
})

test('rechaza un zip bomb antes de cargarlo', async () => {
  const bomb = buildZip([{ name: 'xl/bomb.xml', data: Buffer.alloc(MAX_UNCOMPRESSED_BYTES + 1) }])
  await assert.rejects(readEmployeesWorkbook(bomb), fileError(/descomprimido/))
})

test('acepta 500 empleados y rechaza 501', async () => {
  const ok = await build(Array.from({ length: MAX_IMPORT_ROWS }, (_, i) => validRow(i)))
  assert.equal((await readEmployeesWorkbook(ok)).rows.length, MAX_IMPORT_ROWS)

  const tooMany = await build(Array.from({ length: MAX_IMPORT_ROWS + 1 }, (_, i) => validRow(i)))
  await assert.rejects(readEmployeesWorkbook(tooMany), fileError(/más de 500/))
})

test('reporta las celdas con fórmula sin leer su resultado', async () => {
  const row = { ...validRow(1), nombres: { formula: '1+1', result: 2 } }
  const { cellIssues, rows } = await readEmployeesWorkbook(await build([row]))
  assert.equal(cellIssues.length, 1)
  assert.deepEqual([cellIssues[0].rowNumber, cellIssues[0].column], [2, 'nombres'])
  assert.match(cellIssues[0].message, /fórmula/)
  assert.equal(rows[0].values.nombres, null)
})

test('distingue fecha real de texto con aspecto de fecha y de número', async () => {
  const row = { ...validRow(1), fecha_nacimiento: '15/04/1990', dias_disfrutados: 3 }
  const { rows } = await readEmployeesWorkbook(await build([row]))
  assert.equal(rows[0].values.fecha_nacimiento, '15/04/1990')
  assert.equal(rows[0].values.dias_disfrutados, 3)
  assert.deepEqual(rows[0].values.fecha_ingreso, { date: '2024-01-15' })
})

test('ignora filas vacías intercaladas conservando la numeración', async () => {
  const buffer = await build([validRow(1), {}, {}, validRow(2)])
  const { rows } = await readEmployeesWorkbook(buffer)
  assert.deepEqual(rows.map((row) => row.rowNumber), [2, 5])
})

test('rechaza cabeceras faltantes, extra o renombradas', async () => {
  const missing = await build([validRow(1)], (_, sheet) => { sheet.getCell(1, 3).value = null })
  await assert.rejects(readEmployeesWorkbook(missing), fileError(/faltan: correo/))

  const renamed = await build([validRow(1)], (_, sheet) => { sheet.getCell(1, 3).value = 'email' })
  await assert.rejects(readEmployeesWorkbook(renamed), fileError(/faltan: correo; sobran: email/))

  const extra = await build([validRow(1)], (_, sheet) => { sheet.getCell(1, COLUMN_KEYS.length + 1).value = 'salario' })
  await assert.rejects(readEmployeesWorkbook(extra), fileError(/sobran: salario/))
})

test('rechaza una versión distinta de la plantilla o un archivo que no es la plantilla', async () => {
  const old = await build([validRow(1)], (workbook) => { workbook.subject = 'zentra-plantilla-empleados-v0' })
  await assert.rejects(readEmployeesWorkbook(old), fileError(/versión 0/))

  const other = await build([validRow(1)], (workbook) => { workbook.subject = '' })
  await assert.rejects(readEmployeesWorkbook(other), fileError(/no parece ser la plantilla/))
  assert.ok(TEMPLATE_SUBJECT.length > 0)
})

test('rechaza un libro sin la hoja de datos', async () => {
  const buffer = await build([validRow(1)], (workbook) => { workbook.getWorksheet(DATA_SHEET)!.name = 'Otra' })
  await assert.rejects(readEmployeesWorkbook(buffer), fileError(/No se encontró la hoja/))
})
