import assert from 'node:assert/strict'
import test from 'node:test'
import type { ExistingEmployees, ImportCatalogs, ParsedRow } from './employee-import.types'
import { planImport } from './import-plan'

const catalogs = (overrides: Partial<ImportCatalogs> = {}): ImportCatalogs => ({
  cargos: [{ id: 1, nombre: 'Analista', departamentoId: 1, departamento: 'Tecnología' }],
  jornadas: [{ id: 10, nombre: 'Tiempo completo', activa: true }],
  ubicaciones: [{ id: 20, nombre: 'Oficina', activa: true }],
  escala: [{ mesesDesde: 12, dias: 14 }, { mesesDesde: 60, dias: 18 }],
  zonaHoraria: 'America/Santo_Domingo',
  ...overrides,
})

const none: ExistingEmployees = { correos: new Set(), documentos: new Set() }

const row = (overrides: Partial<ParsedRow> = {}): ParsedRow => ({
  rowNumber: 2, nombres: 'María', apellidos: 'Pérez', correo: 'maria@x.com',
  documentoIdentidad: '40230712537', departamento: 'Tecnología', cargo: 'Analista',
  fechaIngreso: '2024-01-15', jornada: null, remoto: false, ubicacion: null,
  telefono: null, direccion: null, fechaNacimiento: null, diasDisfrutados: 0, ...overrides,
})

const TODAY = '2026-12-18'
const errors = (plan: ReturnType<typeof planImport>) => plan.issues.filter((i) => i.severity === 'error')

test('un empleado con 2 años crea saldo del último aniversario con 14 días', () => {
  const plan = planImport([row({ diasDisfrutados: 3 })], catalogs(), none, TODAY)
  assert.equal(errors(plan).length, 0)
  assert.deepEqual(plan.planned[0].saldo, { periodoInicio: '2026-01-15', diasCorrespondientes: 14, diasDisfrutados: 3 })
})

test('con menos de 12 meses no hay saldo y solo se avisa; con días disfrutados es error', () => {
  const recent = planImport([row({ fechaIngreso: '2026-06-01' })], catalogs(), none, TODAY)
  assert.equal(recent.planned[0].saldo, null)
  assert.ok(recent.issues.some((i) => i.severity === 'aviso' && i.column === 'fecha_ingreso'))

  const invalid = planImport([row({ fechaIngreso: '2026-06-01', diasDisfrutados: 1 })], catalogs(), none, TODAY)
  assert.equal(invalid.planned.length, 0)
  assert.equal(errors(invalid)[0].column, 'dias_disfrutados')
})

test('días disfrutados mayores que los correspondientes son error', () => {
  const plan = planImport([row({ diasDisfrutados: 15 })], catalogs(), none, TODAY)
  assert.equal(plan.planned.length, 0)
  assert.match(errors(plan)[0].message, /14 días/)
})

test('correo o cédula ya existentes son error y no se planifican', () => {
  const existing: ExistingEmployees = { correos: new Set(['maria@x.com']), documentos: new Set(['40230712537']) }
  const plan = planImport([row()], catalogs(), existing, TODAY)
  assert.equal(plan.planned.length, 0)
  assert.deepEqual(errors(plan).map((i) => i.column), ['correo', 'documento_identidad'])
})

test('reglas de fecha: ingreso futuro y menor de edad bloquean la fila', () => {
  const plan = planImport([row({ fechaIngreso: '2027-01-01', fechaNacimiento: '2015-01-01' })], catalogs(), none, TODAY)
  assert.equal(plan.planned.length, 0)
  assert.deepEqual(errors(plan).map((i) => i.column), ['fecha_ingreso', 'fecha_nacimiento'])
})

test('escala vacía es un error del archivo, no de cada fila', () => {
  const plan = planImport([row(), row({ rowNumber: 3, correo: 'b@x.com' })], catalogs({ escala: [] }), none, TODAY)
  assert.equal(plan.planned.length, 0)
  assert.equal(plan.fileErrors.length, 1)
  assert.match(plan.fileErrors[0], /escala de vacaciones/)
})

test('las filas válidas se planifican aunque otras tengan errores', () => {
  const plan = planImport([row(), row({ rowNumber: 3, correo: 'b@x.com', cargo: 'Inexistente' })], catalogs(), none, TODAY)
  assert.deepEqual(plan.planned.map((p) => p.row.rowNumber), [2])
  assert.equal(errors(plan).length, 1)
})
