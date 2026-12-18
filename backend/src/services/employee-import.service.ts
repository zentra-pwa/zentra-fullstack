import { HttpError } from '../errors/http-error'
import type {
  ConfirmResult,
  EmployeeImportRepository,
  EmployeeImportService,
  ImportIssue,
} from '../employees/employee-import.types'
import { buildReport, type ImportReport } from '../employees/import-report'
import { planImport } from '../employees/import-plan'
import { todayInTimeZone } from '../employees/plain-date'
import { getTemplateBuffer } from '../employees/template'
import { validateRows } from '../employees/row-validator'
import { ImportFileError, readEmployeesWorkbook } from '../employees/xlsx-reader'
import type { PlannedEmployee } from '../employees/employee-import.types'

const UNIQUE_VIOLATION = '23505'

export class DefaultEmployeeImportService implements EmployeeImportService {
  constructor(
    private readonly repository: EmployeeImportRepository,
    private readonly now: () => Date = () => new Date(),
  ) {}

  getTemplate(): Promise<Buffer> {
    return getTemplateBuffer()
  }

  async validate(file: Buffer): Promise<ImportReport> {
    return (await this.analyze(file)).report
  }

  async confirm(file: Buffer, actorId: number): Promise<ConfirmResult> {
    // El archivo se revalida completo: entre validar y confirmar la base pudo cambiar.
    const { report, planned } = await this.analyze(file)
    if (!report.listo) return { kind: 'invalid', report }

    try {
      const creados = await this.repository.insertImport(planned, actorId)
      return { kind: 'created', creados, avisos: report.avisos }
    } catch (error) {
      if (typeof error === 'object' && error !== null && (error as { code?: string }).code === UNIQUE_VIOLATION) {
        throw new HttpError(
          409,
          'import_conflict',
          'Otro proceso creó empleados con el mismo correo o cédula mientras se importaba. No se guardó nada: valida el archivo de nuevo.',
        )
      }
      throw error
    }
  }

  private async analyze(file: Buffer): Promise<{ report: ImportReport; planned: PlannedEmployee[] }> {
    let read
    try {
      read = await readEmployeesWorkbook(file)
    } catch (error) {
      if (!(error instanceof ImportFileError)) throw error
      return {
        report: buildReport({ totalRows: 0, readyCount: 0, fileErrors: [error.message], issues: [] }),
        planned: [],
      }
    }

    const { parsed, issues } = validateRows(read.rows, read.cellIssues)
    if (parsed.length === 0) {
      return {
        report: buildReport({ totalRows: read.rows.length, readyCount: 0, fileErrors: [], issues }),
        planned: [],
      }
    }

    const [catalogs, existing] = await Promise.all([
      this.repository.loadCatalogs(),
      this.repository.findExisting(
        parsed.map((row) => row.correo),
        parsed.map((row) => row.documentoIdentidad),
      ),
    ])
    const today = todayInTimeZone(this.now(), catalogs.zonaHoraria)
    const plan = planImport(parsed, catalogs, existing, today)

    const allIssues: ImportIssue[] = [...issues, ...plan.issues]
    return {
      report: buildReport({
        totalRows: read.rows.length,
        readyCount: plan.planned.length,
        fileErrors: plan.fileErrors,
        issues: allIssues,
      }),
      planned: plan.planned,
    }
  }
}
