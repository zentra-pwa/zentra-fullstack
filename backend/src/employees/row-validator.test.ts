import assert from 'node:assert/strict'
import test from 'node:test'
import { COLUMN_KEYS, type ColumnKey } from './import-columns'
import { validateDates, validateRows } from './row-validator'
import type { RawRow, RawValue } from './xlsx-reader'

function raw(overrides: Partial<Record<ColumnKey, RawValue>> = {}, rowNumber = 2): RawRow {
  const values = Object.fromEntries(COLUMN_KEYS.map((key) => [key, null])) as Record<ColumnKey, RawValue>
  Object.assign(values, {
    nombres: 'María',
    apellidos: 'Pérez',
    correo: 'maria@empresa.com',
    documento_identidad: '402-3071253-7',
    departamento: 'Tecnología',
    cargo: 'Analista',
    fecha_ingreso: { date: '2024-01-15' },
  }, overrides)
  return { rowNumber, values }
}

const run = (row: RawRow) => validateRows([row], [])
const errorsOf = (row: RawRow) => run(row).issues.filter((i) => i.severity === 'error')

test('una fila válida se normaliza: correo en minúsculas, cédula sin guiones, remoto por defecto No', () => {
  const { parsed, issues } = run(raw({ correo: 'Maria@Empresa.COM' }))
  assert.deepEqual(issues, [])
  assert.equal(parsed[0].correo, 'maria@empresa.com')
  assert.equal(parsed[0].documentoIdentidad, '40230712537')
  assert.equal(parsed[0].remoto, false)
  assert.equal(parsed[0].diasDisfrutados, 0)
})

test('campos obligatorios vacíos generan error con su columna', () => {
  const issues = errorsOf(raw({ nombres: null, cargo: null, fecha_ingreso: null }))
  assert.deepEqual(issues.map((i) => i.column).sort(), ['cargo', 'fecha_ingreso', 'nombres'])
})

test('límites: nombres 100/101, correo 254/255, teléfono 20/21, dirección 255/256', () => {
  const ok = (key: ColumnKey, value: string) => assert.deepEqual(errorsOf(raw({ [key]: value })), [], key)
  const bad = (key: ColumnKey, value: string) =>
    assert.ok(errorsOf(raw({ [key]: value })).some((i) => i.column === key), key)

  ok('nombres', 'A'.repeat(100))
  bad('nombres', 'A'.repeat(101))
  ok('apellidos', 'A'.repeat(100))
  bad('apellidos', 'A'.repeat(101))
  const email = (length: number) => `${'a'.repeat(64)}@${'b'.repeat(63)}.${'c'.repeat(63)}.${'d'.repeat(length - 64 - 63 - 63 - 3 - 4)}.com`
  ok('correo', email(254))
  bad('correo', email(255))
  ok('telefono', '+1 809 555 0101 123')
  assert.equal('+1 809 555 0101 123'.length, 19)
  ok('telefono', '1'.repeat(20))
  bad('telefono', '1'.repeat(21))
  ok('direccion', 'D'.repeat(255))
  bad('direccion', 'D'.repeat(256))
})

test('los nombres deben empezar con una letra (bloquea =, +, -, @)', () => {
  for (const prefix of ['=', '+', '-', '@', '1']) {
    assert.ok(errorsOf(raw({ nombres: `${prefix}SUMA(A1)` })).some((i) => i.column === 'nombres'), prefix)
  }
  assert.deepEqual(errorsOf(raw({ nombres: 'Ángel' })), [])
})

test('el teléfono admite + inicial y rechaza letras', () => {
  assert.deepEqual(errorsOf(raw({ telefono: '+1 (809) 555-0101' })), [])
  assert.deepEqual(errorsOf(raw({ telefono: 8095550101 })), [])
  assert.ok(errorsOf(raw({ telefono: 'llamar' })).some((i) => i.column === 'telefono'))
  assert.ok(errorsOf(raw({ telefono: '=1+1' })).some((i) => i.column === 'telefono'))
})

test('cédula: formato inválido es error; dígito verificador malo solo avisa', () => {
  assert.ok(errorsOf(raw({ documento_identidad: '1234' })).some((i) => i.column === 'documento_identidad'))
  assert.ok(errorsOf(raw({ documento_identidad: 40230712537 })).some((i) => /texto/.test(i.message)))

  const { parsed, issues } = run(raw({ documento_identidad: '001-1391820-4' }))
  assert.equal(parsed.length, 1, 'no bloquea')
  assert.deepEqual(issues.map((i) => i.severity), ['aviso'])
})

test('remoto acepta Sí/Si/No sin importar mayúsculas y tildes; otro valor es error', () => {
  assert.equal(run(raw({ remoto: 'Sí' })).parsed[0].remoto, true)
  assert.equal(run(raw({ remoto: 'si' })).parsed[0].remoto, true)
  assert.equal(run(raw({ remoto: 'NO' })).parsed[0].remoto, false)
  assert.equal(run(raw({ remoto: null })).parsed[0].remoto, false)
  assert.ok(errorsOf(raw({ remoto: 'quizás' })).some((i) => i.column === 'remoto'))
  assert.ok(errorsOf(raw({ remoto: 1 })).some((i) => i.column === 'remoto'))
})

test('las fechas deben ser celdas de fecha, no texto', () => {
  assert.ok(errorsOf(raw({ fecha_ingreso: '15/01/2024' })).some((i) => i.column === 'fecha_ingreso'))
  assert.ok(errorsOf(raw({ fecha_nacimiento: 33000 })).some((i) => i.column === 'fecha_nacimiento'))
})

test('dias_disfrutados debe ser un entero de 0 o más', () => {
  assert.equal(run(raw({ dias_disfrutados: 5 })).parsed[0].diasDisfrutados, 5)
  for (const bad of [-1, 1.5, 'tres']) {
    assert.ok(errorsOf(raw({ dias_disfrutados: bad })).some((i) => i.column === 'dias_disfrutados'), String(bad))
  }
})

test('duplicados en el archivo: correo con otra capitalización y cédula con y sin guiones', () => {
  const rows = [
    raw({ correo: 'ana@x.com', documento_identidad: '402-3071253-7' }, 2),
    raw({ correo: 'ANA@x.com', documento_identidad: '00113918205' }, 3),
    raw({ correo: 'otra@x.com', documento_identidad: '40230712537' }, 4),
  ]
  const { parsed, issues } = validateRows(rows, [])
  assert.deepEqual(parsed.map((p) => p.rowNumber), [2])
  assert.deepEqual(
    issues.filter((i) => i.severity === 'error').map((i) => [i.rowNumber, i.column]),
    [[3, 'correo'], [4, 'documento_identidad']],
  )
})

test('las celdas con problema del lector bloquean su fila', () => {
  const { parsed, issues } = validateRows([raw()], [{ rowNumber: 2, column: 'nombres', message: 'contiene una fórmula' }])
  assert.equal(parsed.length, 0)
  assert.equal(issues[0].message, 'contiene una fórmula.')
})

test('fecha de ingreso: hoy es válido y mañana es error', () => {
  const row = run(raw({ fecha_ingreso: { date: '2026-12-18' } })).parsed[0]
  assert.deepEqual(validateDates(row, '2026-12-18'), [])
  assert.equal(validateDates(row, '2026-12-17')[0].column, 'fecha_ingreso')
})

test('edad: 18 años cumplidos hoy es válido y mañana es error', () => {
  const row = run(raw({ fecha_nacimiento: { date: '2008-12-18' } })).parsed[0]
  assert.deepEqual(validateDates(row, '2026-12-18'), [])
  assert.equal(validateDates(row, '2026-12-17')[0].column, 'fecha_nacimiento')
  const future = run(raw({ fecha_nacimiento: { date: '2030-01-01' } })).parsed[0]
  assert.equal(validateDates(future, '2026-12-18')[0].column, 'fecha_nacimiento')
})
