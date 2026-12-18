import { Router } from 'express'
import type { RequestHandler } from 'express'
import { createEmployeeImportController } from '../controllers/employee-import.controller'
import type { EmployeeImportService } from '../employees/employee-import.types'
import { requireRrhh } from '../middleware/require-rrhh'
import { uploadXlsx } from '../middleware/upload-xlsx'

export function createEmployeesRouter(
  service: EmployeeImportService,
  authenticate: RequestHandler,
): Router {
  const router = Router()
  const controller = createEmployeeImportController(service)

  // authenticate y requireRrhh van antes de multer: nadie sin permiso llega a subir archivos.
  router.get('/import/template', authenticate, requireRrhh, controller.template)
  router.post('/import/validate', authenticate, requireRrhh, uploadXlsx, controller.validate)
  router.post('/import/confirm', authenticate, requireRrhh, uploadXlsx, controller.confirm)

  return router
}
