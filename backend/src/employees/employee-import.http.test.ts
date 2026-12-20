import assert from 'node:assert/strict'
import { once } from 'node:events'
import test from 'node:test'
import type { RequestHandler } from 'express'
import ExcelJS from 'exceljs'
import { createApp } from '../app'
import { HttpError } from '../errors/http-error'
import { DefaultEmployeeImportService } from '../services/employee-import.service'
import type { EmployeeImportRepository, ImportCatalogs, PlannedEmployee } from './employee-import.types'
import { MAX_FILE_BYTES, TEMPLATE_SUBJECT } from './import-columns'
import { build, validRow } from './test-support'

const CATALOGS: ImportCatalogs = {
  cargos: [{ id: 1, nombre: 'Analista', departamentoId: 1, departamento: 'Tecnología' }],
  jornadas: [{ id: 10, nombre: 'Tiempo completo', activa: true }],
  ubicaciones: [{ id: 20, nombre: 'Oficina', activa: true }],
  escala: [{ mesesDesde: 12, dias: 14 }],
  zonaHoraria: 'America/Santo_Domingo',
}

const inserted: PlannedEmployee[] = []
const repository: EmployeeImportRepository = {
  loadCatalogs: async () => CATALOGS,
  findExisting: async () => ({ correos: new Set(), documentos: new Set() }),
  insertImport: async (planned) => {
    inserted.push(...planned)
    return planned.map((p, i) => ({ id: i + 1, correo: p.row.correo, nombre: p.row.nombres }))
  },
}

const authenticate: RequestHandler = (req, res, next) => {
  const token = req.get('authorization')
  if (token === 'Bearer rrhh') res.locals.authenticatedUser = { employeeId: 5, role: 'rrhh', sessionId: 's' }
  else if (token === 'Bearer emp') res.locals.authenticatedUser = { employeeId: 6, role: 'empleado', sessionId: 's' }
  else return next(new HttpError(401, 'unauthorized', 'Autenticación requerida.'))
  next()
}

const app = createApp({
  accountService: { inviteEmployee: async () => {}, activateAccount: async () => {}, requestPasswordReset: async () => {}, verifyResetCode: async () => '', resetPassword: async () => {}, changePassword: async () => {} },
  appEnv: 'local',
  authService: { login: async () => { throw new Error('x') }, refresh: async () => { throw new Error('x') }, logout: async () => {} },
  authenticate,
  checkDatabase: async () => {},
  employeeImportService: new DefaultEmployeeImportService(repository, () => new Date('2026-12-18T15:00:00Z')),
  frontendOrigin: 'http://localhost:5173',
  secureCookies: false,
  sessionsService: { list: async () => [], revoke: async () => {} },
})

async function withServer(run: (baseUrl: string) => Promise<void>): Promise<void> {
  const server = app.listen(0)
  await once(server, 'listening')
  try {
    const address = server.address()
    assert.ok(address && typeof address !== 'string')
    await run(`http://127.0.0.1:${address.port}`)
  } finally {
    const closed = once(server, 'close')
    server.close()
    await closed
  }
}

const XLSX = 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
const form = (buffer: Buffer, field = 'file') => {
  const body = new FormData()
  body.append(field, new Blob([new Uint8Array(buffer)], { type: XLSX }), 'empleados.xlsx')
  return body
}
const post = (baseUrl: string, path: string, body?: BodyInit, token = 'rrhh') =>
  fetch(`${baseUrl}/api/employees/import/${path}`, { method: 'POST', body, headers: { authorization: `Bearer ${token}` } })

test('sin token es 401 y con rol de empleado es 403, en las tres rutas', async () => {
  await withServer(async (baseUrl) => {
    for (const [method, path] of [['GET', 'template'], ['POST', 'validate'], ['POST', 'confirm']] as const) {
      const anonymous = await fetch(`${baseUrl}/api/employees/import/${path}`, { method })
      assert.equal(anonymous.status, 401, path)
      const employee = await fetch(`${baseUrl}/api/employees/import/${path}`, { method, headers: { authorization: 'Bearer emp' } })
      assert.equal(employee.status, 403, path)
    }
  })
})

test('la plantilla se descarga como .xlsx con la versión y las cabeceras esperadas', async () => {
  await withServer(async (baseUrl) => {
    const response = await fetch(`${baseUrl}/api/employees/import/template`, { headers: { authorization: 'Bearer rrhh' } })
    assert.equal(response.status, 200)
    assert.equal(response.headers.get('content-type'), XLSX)
    assert.match(response.headers.get('content-disposition') ?? '', /plantilla-empleados-v1\.xlsx/)

    const workbook = new ExcelJS.Workbook()
    await workbook.xlsx.load(Buffer.from(await response.arrayBuffer()) as unknown as ArrayBuffer)
    assert.equal(workbook.subject, TEMPLATE_SUBJECT)
  })
})

test('validate responde 200 con un archivo limpio y no inserta nada', async () => {
  inserted.length = 0
  await withServer(async (baseUrl) => {
    const response = await post(baseUrl, 'validate', form(await build([validRow(1)])))
    const body = await response.json() as { listo: boolean; resumen: { empleadosListos: number } }
    assert.equal(response.status, 200)
    assert.equal(body.listo, true)
    assert.equal(body.resumen.empleadosListos, 1)
    assert.equal(inserted.length, 0)
  })
})

test('validate responde 422 con el reporte cuando hay errores', async () => {
  await withServer(async (baseUrl) => {
    const response = await post(baseUrl, 'validate', form(await build([{ ...validRow(1), cargo: 'Inexistente' }])))
    const body = await response.json() as { listo: boolean; errores: { mensaje: string }[] }
    assert.equal(response.status, 422)
    assert.equal(body.listo, false)
    assert.match(body.errores[0].mensaje, /^Fila 2, columna «cargo»/)
  })
})

test('confirm crea los empleados y responde 201 con sus ids', async () => {
  inserted.length = 0
  await withServer(async (baseUrl) => {
    const response = await post(baseUrl, 'confirm', form(await build([validRow(1), validRow(2)])))
    const body = await response.json() as { creados: { id: number; correo: string }[] }
    assert.equal(response.status, 201)
    assert.deepEqual(body.creados.map((c) => c.correo), ['maria1@empresa.com', 'maria2@empresa.com'])
    assert.equal(inserted.length, 2)
  })
})

test('confirm con errores responde 422 y no inserta', async () => {
  inserted.length = 0
  await withServer(async (baseUrl) => {
    const response = await post(baseUrl, 'confirm', form(await build([{ ...validRow(1), correo: 'mal' }])))
    assert.equal(response.status, 422)
    assert.equal(inserted.length, 0)
  })
})

test('sin archivo, con otro campo, con más de un archivo o sin multipart es 400', async () => {
  await withServer(async (baseUrl) => {
    const file = await build([validRow(1)])
    const none = await post(baseUrl, 'validate', new FormData())
    assert.equal(none.status, 400)
    assert.equal(((await none.json()) as { error: { code: string } }).error.code, 'file_required')

    const wrongField = await post(baseUrl, 'validate', form(file, 'archivo'))
    assert.equal(wrongField.status, 400)
    assert.equal(((await wrongField.json()) as { error: { code: string } }).error.code, 'invalid_upload')

    const two = new FormData()
    two.append('file', new Blob([new Uint8Array(file)]), 'a.xlsx')
    two.append('file', new Blob([new Uint8Array(file)]), 'b.xlsx')
    assert.equal((await post(baseUrl, 'validate', two)).status, 400)

    const notMultipart = await fetch(`${baseUrl}/api/employees/import/validate`, {
      method: 'POST',
      headers: { authorization: 'Bearer rrhh', 'content-type': 'application/json' },
      body: '{}',
    })
    assert.equal(notMultipart.status, 400)
  })
})

test('un archivo de más de 1 MB es 413', async () => {
  await withServer(async (baseUrl) => {
    const response = await post(baseUrl, 'validate', form(Buffer.alloc(MAX_FILE_BYTES + 1, 0x50)))
    assert.equal(response.status, 413)
    assert.equal(((await response.json()) as { error: { code: string } }).error.code, 'file_too_large')
  })
})

test('un archivo que no es xlsx es 422 con error de archivo', async () => {
  await withServer(async (baseUrl) => {
    const response = await post(baseUrl, 'validate', form(Buffer.from('a,b\n1,2')))
    const body = await response.json() as { erroresArchivo: string[] }
    assert.equal(response.status, 422)
    assert.match(body.erroresArchivo[0], /no es un \.xlsx/)
  })
})
