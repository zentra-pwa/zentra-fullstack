import assert from 'node:assert/strict'
import test from 'node:test'
import type { ImportIssue } from './employee-import.types'
import { buildReport, MAX_REPORT_ENTRIES } from './import-report'

const issue = (rowNumber: number, column: ImportIssue['column'], severity: ImportIssue['severity'] = 'error'): ImportIssue => ({
  severity, rowNumber, column, message: 'no es válido.',
})

test('numera con la fila de Excel y nombra la columna', () => {
  const report = buildReport({ totalRows: 1, readyCount: 0, fileErrors: [], issues: [issue(7, 'correo')] })
  assert.equal(report.errores[0].mensaje, 'Fila 7, columna «correo»: no es válido.')
  assert.equal(report.listo, false)
})

test('ordena por fila y por orden de columna de la plantilla', () => {
  const report = buildReport({
    totalRows: 3, readyCount: 0, fileErrors: [],
    issues: [issue(9, 'nombres'), issue(3, 'cargo'), issue(3, 'nombres')],
  })
  assert.deepEqual(report.errores.map((e) => [e.fila, e.columna]), [[3, 'nombres'], [3, 'cargo'], [9, 'nombres']])
})

test('limita a 100 entradas pero informa el total real', () => {
  const issues = Array.from({ length: 150 }, (_, i) => issue(i + 2, 'correo'))
  const report = buildReport({ totalRows: 150, readyCount: 0, fileErrors: [], issues })
  assert.equal(report.errores.length, MAX_REPORT_ENTRIES)
  assert.equal(report.resumen.totalErrores, 150)
})

test('los avisos no bloquean; los errores del archivo sí y se cuentan aparte', () => {
  const ready = buildReport({ totalRows: 1, readyCount: 1, fileErrors: [], issues: [issue(2, 'jornada', 'aviso')] })
  assert.equal(ready.listo, true)
  assert.equal(ready.resumen.totalAvisos, 1)
  assert.equal(ready.avisos.length, 1)

  const blocked = buildReport({ totalRows: 1, readyCount: 0, fileErrors: ['No hay jornadas activas.'], issues: [] })
  assert.equal(blocked.listo, false)
  assert.deepEqual(blocked.erroresArchivo, ['No hay jornadas activas.'])
  assert.equal(blocked.resumen.totalErrores, 1)
})

test('los mensajes no usan jerga técnica', () => {
  const report = buildReport({ totalRows: 1, readyCount: 0, fileErrors: [], issues: [issue(2, 'cargo')] })
  assert.doesNotMatch(JSON.stringify(report), /undefined|null|\[object|ZodError|violates/i)
})
