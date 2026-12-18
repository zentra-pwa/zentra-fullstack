import type { ImportReport } from './import-report'
import type { ColumnKey } from './import-columns'
import type { EscalaEntry } from './vacation-balance'
import type { IsoDate } from './plain-date'

export type Severity = 'error' | 'aviso'

/** Un problema (error que bloquea o aviso que no) ubicado en una fila y columna de Excel. */
export interface ImportIssue {
  severity: Severity
  /** null: problema que no es de una fila concreta. */
  rowNumber: number | null
  column: ColumnKey | null
  message: string
}

/** Fila con el formato ya comprobado (sin consultar catálogos ni fechas relativas a hoy). */
export interface ParsedRow {
  rowNumber: number
  nombres: string
  apellidos: string
  correo: string
  /** 11 dígitos, sin guiones. */
  documentoIdentidad: string
  departamento: string
  cargo: string
  fechaIngreso: IsoDate
  jornada: string | null
  remoto: boolean
  ubicacion: string | null
  telefono: string | null
  direccion: string | null
  fechaNacimiento: IsoDate | null
  diasDisfrutados: number
}

export interface CatalogCargo {
  id: number
  nombre: string
  departamentoId: number
  departamento: string
}

export interface CatalogItem {
  id: number
  nombre: string
  activa: boolean
}

/** Datos de referencia leídos de la base en cada validación (nunca en caché). */
export interface ImportCatalogs {
  cargos: CatalogCargo[]
  jornadas: CatalogItem[]
  ubicaciones: CatalogItem[]
  escala: EscalaEntry[]
  zonaHoraria: string
}

export interface ExistingEmployees {
  correos: ReadonlySet<string>
  documentos: ReadonlySet<string>
}

export interface PlannedBalance {
  periodoInicio: IsoDate
  diasCorrespondientes: number
  diasDisfrutados: number
}

/** Empleado listo para insertarse. */
export interface PlannedEmployee {
  row: ParsedRow
  cargoId: number
  jornadaId: number
  ubicacionId: number | null
  saldo: PlannedBalance | null
}

export interface CreatedEmployee {
  id: number
  correo: string
  nombre: string
}

export interface EmployeeImportRepository {
  /** Lee los catálogos en consultas paralelas y de tamaño fijo. */
  loadCatalogs(): Promise<ImportCatalogs>
  /** Una sola consulta con arreglos: no crece con el número de filas. */
  findExisting(correos: string[], documentos: string[]): Promise<ExistingEmployees>
  /** Inserta todo en una transacción; si algo falla no queda nada. */
  insertImport(planned: readonly PlannedEmployee[], actorId: number): Promise<CreatedEmployee[]>
}

export type ConfirmResult =
  | { kind: 'invalid'; report: ImportReport }
  | { kind: 'created'; creados: CreatedEmployee[]; avisos: ImportReport['avisos'] }

export interface EmployeeImportService {
  getTemplate(): Promise<Buffer>
  /** No escribe nada en la base. */
  validate(file: Buffer): Promise<ImportReport>
  /** Revalida el archivo completo y, si está limpio, crea los empleados. */
  confirm(file: Buffer, actorId: number): Promise<ConfirmResult>
}
