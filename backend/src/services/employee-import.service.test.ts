import assert from 'node:assert/strict'
import test from 'node:test'
import type {
  CreatedEmployee,
  EmployeeImportRepository,
  ExistingEmployees,
  ImportCatalogs,
  PlannedEmployee,
} from '../employees/employee-import.types'
import { build, makeCedula, validRow } from '../employees/test-support'
import { HttpError } from '../errors/http-error'
import { DefaultEmployeeImportService } from './employee-import.service'

const CATALOGS: ImportCatalogs = {
  cargos: [{ id: 1, nombre: 'Analista', departamentoId: 1, departamento: 'Tecnología' }],
  jornadas: [{ id: 10, nombre: 'Tiempo completo', activa: true }],
  ubicaciones: [{ id: 20, nombre: 'Oficina', activa: true }],
  escala: [{ mesesDesde: 12, dias: 14 }, { mesesDesde: 60, dias: 18 }],
  zonaHoraria: 'America/Santo_Domingo',
}

class FakeRepository implements EmployeeImportRepository {
  catalogCalls = 0
  existingCalls: { correos: string[]; documentos: string[] }[] = []
  inserted: { planned: readonly PlannedEmployee[]; actorId: number }[] = []
  existing: ExistingEmployees = { correos: new Set(), documentos: new Set() }
  insertError: unknown

  async loadCatalogs() { this.catalogCalls++; return CATALOGS }
  async findExisting(correos: string[], documentos: string[]) {
    this.existingCalls.push({ correos, documentos })
    return this.existing
  }
  async insertImport(planned: readonly PlannedEmployee[], actorId: number): Promise<CreatedEmployee[]> {
    if (this.insertError) throw this.insertError
    this.inserted.push({ planned, actorId })
    return planned.map((p, i) => ({ id: i + 1, correo: p.row.correo, nombre: `${p.row.nombres} ${p.row.apellidos}` }))
  }
}

const NOW = new Date('2026-12-18T15:00:00Z')
const setup = () => {
  const repository = new FakeRepository()
  return { repository, service: new DefaultEmployeeImportService(repository, () => NOW) }
}

test('validate no escribe nada y consulta catálogos y existentes una sola vez', async () => {
  const { repository, service } = setup()
  const report = await service.validate(await build([validRow(1), validRow(2)]))

  assert.equal(report.listo, true)
  assert.equal(report.resumen.empleadosListos, 2)
  assert.equal(repository.inserted.length, 0)
  assert.equal(repository.catalogCalls, 1)
  assert.equal(repository.existingCalls.length, 1)
  assert.deepEqual(repository.existingCalls[0].correos, ['maria1@empresa.com', 'maria2@empresa.com'])
})

test('confirm revalida el archivo completo antes de insertar y pasa el actor', async () => {
  const { repository, service } = setup()
  const result = await service.confirm(await build([validRow(1)]), 77)

  assert.equal(result.kind, 'created')
  assert.equal(repository.catalogCalls, 1, 'volvió a leer la base')
  assert.equal(repository.inserted[0].actorId, 77)
  assert.equal(repository.inserted[0].planned[0].row.correo, 'maria1@empresa.com')
  assert.equal(repository.inserted[0].planned[0].row.documentoIdentidad, makeCedula(1))
})

test('un correo o cédula existente produce errores y no inserta nada', async () => {
  const { repository, service } = setup()
  repository.existing = { correos: new Set(['maria2@empresa.com']), documentos: new Set() }

  const result = await service.confirm(await build([validRow(1), validRow(2)]), 1)
  assert.equal(result.kind, 'invalid')
  assert.equal(repository.inserted.length, 0)
  if (result.kind === 'invalid') {
    assert.equal(result.report.errores[0].fila, 3)
    assert.match(result.report.errores[0].mensaje, /ya existe un empleado con este correo/)
  }
})

test('los avisos no bloquean: jornada y ubicación únicas se asignan, cédula dudosa pasa', async () => {
  const { repository, service } = setup()
  const row = { ...validRow(1), documento_identidad: '00113918204' }
  const result = await service.confirm(await build([row]), 1)

  assert.equal(result.kind, 'created')
  if (result.kind === 'created') assert.ok(result.avisos.length >= 2)
  assert.equal(repository.inserted[0].planned[0].jornadaId, 10)
  assert.equal(repository.inserted[0].planned[0].ubicacionId, 20)
})

test('un archivo inválido se reporta sin tocar la base', async () => {
  const { repository, service } = setup()
  const report = await service.validate(Buffer.from('no es un excel'))

  assert.equal(report.listo, false)
  assert.match(report.erroresArchivo[0], /no es un \.xlsx/)
  assert.equal(repository.catalogCalls, 0)
  assert.equal(repository.existingCalls.length, 0)
})

test('si todas las filas tienen errores de formato no se consulta la base', async () => {
  const { repository, service } = setup()
  const report = await service.validate(await build([{ ...validRow(1), correo: 'sin-arroba' }]))

  assert.equal(report.listo, false)
  assert.equal(report.resumen.totalErrores, 1)
  assert.equal(repository.catalogCalls, 0)
})

test('un choque de unicidad al insertar se informa como conflicto y no como error interno', async () => {
  const { repository, service } = setup()
  repository.insertError = Object.assign(new Error('duplicate key'), { code: '23505' })

  await assert.rejects(
    service.confirm(await build([validRow(1)]), 1),
    (error: unknown) => error instanceof HttpError && error.status === 409 && error.code === 'import_conflict',
  )
})

test('otros errores de la base se propagan tal cual', async () => {
  const { repository, service } = setup()
  repository.insertError = new Error('boom')
  await assert.rejects(service.confirm(await build([validRow(1)]), 1), /boom/)
})
