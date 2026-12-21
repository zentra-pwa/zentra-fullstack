import type { RequestHandler } from 'express'
import { HttpError } from '../errors/http-error'
import type { EmployeeImportService } from '../employees/employee-import.types'
import { TEMPLATE_VERSION } from '../employees/import-columns'

const XLSX_MIME = 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'

function requireFile(file: Express.Multer.File | undefined): Buffer {
  if (!file) {
    throw new HttpError(400, 'file_required', 'Adjunta el archivo .xlsx en el campo «file».')
  }
  return file.buffer
}

export function createEmployeeImportController(service: EmployeeImportService): {
  template: RequestHandler
  validate: RequestHandler
  confirm: RequestHandler
} {
  return {
    template: async (_req, res) => {
      const buffer = await service.getTemplate()
      res
        .type(XLSX_MIME)
        .set('Content-Disposition', `attachment; filename="plantilla-empleados-v${TEMPLATE_VERSION}.xlsx"`)
        .send(buffer)
    },

    validate: async (req, res) => {
      const report = await service.validate(requireFile(req.file))
      res.status(report.listo ? 200 : 422).json(report)
    },

    confirm: async (req, res) => {
      const result = await service.confirm(requireFile(req.file), res.locals.authenticatedUser.employeeId)
      if (result.kind === 'invalid') {
        res.status(422).json(result.report)
        return
      }
      res.status(201).json({ creados: result.creados, avisos: result.avisos })
    },
  }
}
