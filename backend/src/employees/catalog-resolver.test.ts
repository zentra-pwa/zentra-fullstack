import assert from 'node:assert/strict'
import test from 'node:test'
import { resolveCatalogs } from './catalog-resolver'
import type { ImportCatalogs, ImportIssue, ParsedRow } from './employee-import.types'

const catalogs = (overrides: Partial<ImportCatalogs> = {}): ImportCatalogs => ({
  cargos: [
    { id: 1, nombre: 'Analista', departamentoId: 1, departamento: 'Tecnología' },
    { id: 2, nombre: 'Analista', departamentoId: 2, departamento: 'Finanzas' },
    { id: 3, nombre: 'Gerente', departamentoId: 2, departamento: 'Finanzas' },
  ],
  jornadas: [{ id: 10, nombre: 'Tiempo completo', activa: true }],
  ubicaciones: [{ id: 20, nombre: 'Oficina central', activa: true }],
  escala: [{ mesesDesde: 12, dias: 14 }],
  zonaHoraria: 'America/Santo_Domingo',
  ...overrides,
})

const row = (overrides: Partial<ParsedRow> = {}): ParsedRow => ({
  rowNumber: 2,
  nombres: 'María',
  apellidos: 'Pérez',
  correo: 'maria@x.com',
  documentoIdentidad: '40230712537',
  departamento: 'Tecnología',
  cargo: 'Analista',
  fechaIngreso: '2024-01-15',
  jornada: null,
  remoto: false,
  ubicacion: null,
  telefono: null,
  direccion: null,
  fechaNacimiento: null,
  diasDisfrutados: 0,
  ...overrides,
})

const errors = (issues: ImportIssue[]) => issues.filter((i) => i.severity === 'error')

test('resuelve departamento, cargo, jornada y ubicación sin distinguir mayúsculas ni espacios', () => {
  const result = resolveCatalogs([row({ departamento: '  TECNOLOGÍA ', cargo: 'analista', jornada: 'tiempo   completo', ubicacion: 'OFICINA CENTRAL' })], catalogs())
  assert.deepEqual(result.issues, [])
  assert.deepEqual(result.resolved.map((r) => [r.cargoId, r.jornadaId, r.ubicacionId]), [[1, 10, 20]])
})

test('una tilde distinta no coincide', () => {
  const result = resolveCatalogs([row({ departamento: 'Tecnologia' })], catalogs())
  assert.equal(result.resolved.length, 0)
  assert.equal(result.issues[0].column, 'departamento')
  assert.match(result.issues[0].message, /Opciones: Finanzas, Tecnología/)
})

test('el mismo nombre de cargo en dos departamentos se resuelve por departamento', () => {
  const result = resolveCatalogs([row({ departamento: 'Finanzas', cargo: 'Analista' })], catalogs())
  assert.equal(result.resolved[0].cargoId, 2)
  const missing = resolveCatalogs([row({ departamento: 'Tecnología', cargo: 'Gerente' })], catalogs())
  assert.equal(missing.issues[0].column, 'cargo')
  assert.match(missing.issues[0].message, /no existe en el departamento «Tecnología»/)
})

test('jornada vacía: 1 activa se asigna con aviso; varias es error de fila; ninguna es error del archivo', () => {
  const single = resolveCatalogs([row()], catalogs())
  assert.equal(single.resolved[0].jornadaId, 10)
  assert.deepEqual(single.issues.filter((i) => i.column === 'jornada').map((i) => i.severity), ['aviso'])

  const many = resolveCatalogs([row()], catalogs({ jornadas: [
    { id: 10, nombre: 'A', activa: true }, { id: 11, nombre: 'B', activa: true },
  ] }))
  assert.equal(many.resolved.length, 0)
  assert.equal(errors(many.issues)[0].column, 'jornada')

  const none = resolveCatalogs([row()], catalogs({ jornadas: [{ id: 10, nombre: 'A', activa: false }] }))
  assert.equal(none.resolved.length, 0)
  assert.match(none.fileErrors[0], /No hay jornadas activas/)
})

test('una jornada o ubicación inactiva o inexistente es error', () => {
  const inactive = resolveCatalogs([row({ jornada: 'Vieja' })], catalogs({ jornadas: [
    { id: 10, nombre: 'Tiempo completo', activa: true }, { id: 11, nombre: 'Vieja', activa: false },
  ] }))
  assert.match(errors(inactive.issues)[0].message, /inactiva/)

  const unknown = resolveCatalogs([row({ ubicacion: 'Marte' })], catalogs())
  assert.match(errors(unknown.issues)[0].message, /no existe/)
})

test('remoto con ubicación es una contradicción; remoto sin ubicación no necesita ninguna', () => {
  const contradiction = resolveCatalogs([row({ remoto: true, ubicacion: 'Oficina central' })], catalogs())
  assert.equal(contradiction.resolved.length, 0)
  assert.equal(errors(contradiction.issues)[0].column, 'ubicacion')

  const remote = resolveCatalogs([row({ remoto: true })], catalogs({ ubicaciones: [] }))
  assert.equal(remote.resolved[0].ubicacionId, null)
  assert.deepEqual(remote.fileErrors, [])
})

test('no remoto con ubicación vacía: 1 activa se asigna, varias es error, ninguna es error del archivo', () => {
  assert.equal(resolveCatalogs([row()], catalogs()).resolved[0].ubicacionId, 20)

  const many = resolveCatalogs([row()], catalogs({ ubicaciones: [
    { id: 20, nombre: 'A', activa: true }, { id: 21, nombre: 'B', activa: true },
  ] }))
  assert.equal(errors(many.issues)[0].column, 'ubicacion')

  const none = resolveCatalogs([row()], catalogs({ ubicaciones: [] }))
  assert.match(none.fileErrors[0], /No hay ubicaciones/)
})

test('los mensajes listan como máximo 10 opciones', () => {
  const cargos = Array.from({ length: 15 }, (_, i) => ({
    id: i + 1, nombre: `Cargo ${String(i).padStart(2, '0')}`, departamentoId: 1, departamento: 'Tecnología',
  }))
  const result = resolveCatalogs([row({ cargo: 'Otro' })], catalogs({ cargos }))
  assert.match(result.issues[0].message, /Cargo 09 y 5 más/)
  assert.doesNotMatch(result.issues[0].message, /Cargo 10/)
})
