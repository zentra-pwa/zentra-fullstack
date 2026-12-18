import assert from 'node:assert/strict'
import test from 'node:test'
import { COLUMN_KEYS, IMPORT_COLUMNS, TEMPLATE_SUBJECT, TEMPLATE_VERSION } from './import-columns'

test('las columnas definidas coinciden con las claves y no se repiten', () => {
  assert.deepEqual(IMPORT_COLUMNS.map((column) => column.key), [...COLUMN_KEYS])
  assert.equal(new Set(COLUMN_KEYS).size, COLUMN_KEYS.length)
})

test('toda columna tiene nota y las obligatorias del modelo están marcadas', () => {
  for (const column of IMPORT_COLUMNS) assert.ok(column.note.length > 0, column.key)
  const required = IMPORT_COLUMNS.filter((column) => column.required).map((column) => column.key)
  assert.deepEqual(required, [
    'nombres', 'apellidos', 'correo', 'documento_identidad', 'departamento', 'cargo', 'fecha_ingreso',
  ])
})

test('la versión de la plantilla forma parte de la marca del archivo', () => {
  assert.ok(TEMPLATE_SUBJECT.endsWith(`-v${TEMPLATE_VERSION}`))
})
