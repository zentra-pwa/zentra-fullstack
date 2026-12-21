import type { ImportIssue, ImportCatalogs, ParsedRow, CatalogItem } from './employee-import.types'
import type { ColumnKey } from './import-columns'

export interface ResolvedRow {
  row: ParsedRow
  cargoId: number
  jornadaId: number
  ubicacionId: number | null
}

export interface ResolveResult {
  resolved: ResolvedRow[]
  issues: ImportIssue[]
  /** Problemas que impiden importar cualquier archivo (p. ej. no hay jornadas activas). */
  fileErrors: string[]
}

const MAX_OPTIONS = 10

/** Sin distinguir mayúsculas ni espacios sobrantes; las tildes sí cuentan. */
export function foldName(value: string): string {
  return value.trim().replace(/\s+/g, ' ').toLowerCase()
}

function describeOptions(names: string[]): string {
  const sorted = [...names].sort((a, b) => a.localeCompare(b, 'es'))
  const shown = sorted.slice(0, MAX_OPTIONS).join(', ')
  return sorted.length > MAX_OPTIONS ? `${shown} y ${sorted.length - MAX_OPTIONS} más` : shown
}

function error(row: ParsedRow, column: ColumnKey, message: string): ImportIssue {
  return { severity: 'error', rowNumber: row.rowNumber, column, message }
}

function aviso(row: ParsedRow, column: ColumnKey, message: string): ImportIssue {
  return { severity: 'aviso', rowNumber: row.rowNumber, column, message }
}

interface Pick {
  id?: number
  issue?: ImportIssue
  needsActive?: true
}

/** Resuelve un nombre opcional contra un catálogo; si está vacío usa la única opción activa. */
function pickItem(
  row: ParsedRow,
  column: ColumnKey,
  label: string,
  given: string | null,
  items: readonly CatalogItem[],
  fileErrors: Set<string>,
  noActiveMessage: string,
): Pick {
  const active = items.filter((item) => item.activa)

  if (given !== null) {
    const found = items.find((item) => foldName(item.nombre) === foldName(given))
    if (!found) {
      return { issue: error(row, column, `la ${label} «${given}» no existe. Opciones activas: ${describeOptions(active.map((i) => i.nombre))}.`) }
    }
    if (!found.activa) return { issue: error(row, column, `la ${label} «${found.nombre}» está inactiva.`) }
    return { id: found.id }
  }

  if (active.length === 0) {
    fileErrors.add(noActiveMessage)
    return {}
  }
  if (active.length > 1) {
    return { issue: error(row, column, `indica la ${label}: hay varias activas (${describeOptions(active.map((i) => i.nombre))}).`) }
  }
  return {
    id: active[0].id,
    issue: aviso(row, column, `se asignó la única ${label} activa: «${active[0].nombre}».`),
  }
}

export function resolveCatalogs(rows: readonly ParsedRow[], catalogs: ImportCatalogs): ResolveResult {
  const issues: ImportIssue[] = []
  const fileErrors = new Set<string>()
  const resolved: ResolvedRow[] = []

  const departamentos = [...new Map(catalogs.cargos.map((c) => [c.departamentoId, c.departamento])).values()]

  for (const row of rows) {
    const rowIssues: ImportIssue[] = []
    let failed = false
    const push = (issue: ImportIssue | undefined) => {
      if (!issue) return
      rowIssues.push(issue)
      if (issue.severity === 'error') failed = true
    }

    // Departamento y cargo.
    let cargoId: number | undefined
    const departamentoCargos = catalogs.cargos.filter((c) => foldName(c.departamento) === foldName(row.departamento))
    if (departamentoCargos.length === 0) {
      push(error(row, 'departamento', `el departamento «${row.departamento}» no existe. Opciones: ${describeOptions(departamentos)}.`))
    } else {
      const cargo = departamentoCargos.find((c) => foldName(c.nombre) === foldName(row.cargo))
      if (!cargo) {
        push(error(row, 'cargo', `el cargo «${row.cargo}» no existe en el departamento «${departamentoCargos[0].departamento}». Opciones: ${describeOptions(departamentoCargos.map((c) => c.nombre))}.`))
      } else cargoId = cargo.id
    }

    // Jornada.
    const jornada = pickItem(row, 'jornada', 'jornada', row.jornada, catalogs.jornadas, fileErrors,
      'No hay jornadas activas en el sistema. Crea una jornada antes de importar empleados.')
    push(jornada.issue)

    // Ubicación o remoto.
    let ubicacionId: number | null = null
    if (row.remoto) {
      if (row.ubicacion !== null) {
        push(error(row, 'ubicacion', 'el empleado es remoto, así que la ubicación debe quedar vacía.'))
      }
    } else {
      const ubicacion = pickItem(row, 'ubicacion', 'ubicación', row.ubicacion, catalogs.ubicaciones, fileErrors,
        'No hay ubicaciones de trabajo activas. Crea una ubicación antes de importar, o marca a los empleados como remotos.')
      push(ubicacion.issue)
      ubicacionId = ubicacion.id ?? null
    }

    issues.push(...rowIssues)
    if (!failed && cargoId !== undefined && jornada.id !== undefined && (row.remoto || ubicacionId !== null)) {
      resolved.push({ row, cargoId, jornadaId: jornada.id, ubicacionId })
    }
  }

  return { resolved, issues, fileErrors: [...fileErrors] }
}
