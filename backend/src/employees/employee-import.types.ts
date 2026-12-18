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
