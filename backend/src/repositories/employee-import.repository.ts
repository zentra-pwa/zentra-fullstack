import { sql, type Kysely } from 'kysely'
import type { DB } from '../db-types'
import type {
  CreatedEmployee,
  EmployeeImportRepository,
  ExistingEmployees,
  ImportCatalogs,
  PlannedEmployee,
} from '../employees/employee-import.types'

const DEFAULT_TIME_ZONE = 'America/Santo_Domingo'

export class KyselyEmployeeImportRepository implements EmployeeImportRepository {
  constructor(private readonly db: Kysely<DB>) {}

  async loadCatalogs(): Promise<ImportCatalogs> {
    const [cargos, jornadas, ubicaciones, escala, organizacion] = await Promise.all([
      this.db
        .selectFrom('cargo as c')
        .innerJoin('departamento as d', 'd.id', 'c.departamento_id')
        .select(['c.id', 'c.nombre_cargo', 'c.departamento_id', 'd.nombre_dept'])
        .execute(),
      this.db.selectFrom('jornada').select(['id', 'nombre', 'activa']).execute(),
      this.db.selectFrom('ubicacion_trabajo').select(['id', 'nombre', 'activa']).execute(),
      this.db.selectFrom('escala_vacaciones').select(['meses_servicio_desde', 'dias_vacaciones']).execute(),
      this.db.selectFrom('organizacion').select('zona_horaria').executeTakeFirst(),
    ])

    return {
      cargos: cargos.map((c) => ({
        id: c.id,
        nombre: c.nombre_cargo,
        departamentoId: c.departamento_id,
        departamento: c.nombre_dept,
      })),
      jornadas,
      ubicaciones,
      escala: escala.map((e) => ({ mesesDesde: e.meses_servicio_desde, dias: e.dias_vacaciones })),
      zonaHoraria: organizacion?.zona_horaria ?? DEFAULT_TIME_ZONE,
    }
  }

  async findExisting(correos: string[], documentos: string[]): Promise<ExistingEmployees> {
    const rows = await this.db
      .selectFrom('empleado')
      .select(['correo', 'documento_identidad'])
      .where(sql<boolean>`(correo = ANY(${correos}::text[]) OR documento_identidad = ANY(${documentos}::text[]))`)
      .execute()

    return {
      correos: new Set(rows.map((row) => row.correo)),
      documentos: new Set(rows.map((row) => row.documento_identidad)),
    }
  }

  async insertImport(planned: readonly PlannedEmployee[], actorId: number): Promise<CreatedEmployee[]> {
    if (planned.length === 0) return []

    return this.db.transaction().execute(async (trx) => {
      const inserted = await trx
        .insertInto('empleado')
        .values(planned.map(({ row, cargoId, jornadaId, ubicacionId }) => ({
          nombres: row.nombres,
          apellidos: row.apellidos,
          correo: row.correo,
          documento_identidad: row.documentoIdentidad,
          ubicacion_id: ubicacionId,
          telefono: row.telefono,
          direccion: row.direccion,
          fecha_nacimiento: row.fechaNacimiento,
          cargo_id: cargoId,
          fecha_ingreso: row.fechaIngreso,
          jornada_id: jornadaId,
          estado: 'activo' as const,
          remoto: row.remoto,
        })))
        .returning(['id', 'correo', 'nombres', 'apellidos'])
        .execute()

      // El orden de RETURNING no es contractual: se relaciona por el correo, que es único.
      const byEmail = new Map(inserted.map((employee) => [employee.correo, employee]))
      const created = planned.map((item) => ({ item, employee: byEmail.get(item.row.correo)! }))

      const balances = created.filter(({ item }) => item.saldo !== null)
      if (balances.length > 0) {
        await trx
          .insertInto('saldo_vacaciones')
          .values(balances.map(({ item, employee }) => ({
            empleado_id: employee.id,
            periodo_inicio: item.saldo!.periodoInicio,
            dias_correspondientes: item.saldo!.diasCorrespondientes,
            dias_disfrutados: item.saldo!.diasDisfrutados,
          })))
          .execute()
      }

      // Sin cédula, teléfono, dirección ni fecha de nacimiento: auditoria no se puede borrar ni editar.
      await trx
        .insertInto('auditoria')
        .values(created.map(({ item, employee }) => ({
          actor_id: actorId,
          accion: 'crear',
          entidad: 'empleado',
          entidad_id: String(employee.id),
          origen: 'importacion_excel',
          valores_nuevos: {
            nombres: item.row.nombres,
            apellidos: item.row.apellidos,
            correo: item.row.correo,
            cargo_id: item.cargoId,
            jornada_id: item.jornadaId,
            ubicacion_id: item.ubicacionId,
            remoto: item.row.remoto,
            fecha_ingreso: item.row.fechaIngreso,
            estado: 'activo',
          },
        })))
        .execute()

      return created.map(({ employee }) => ({
        id: employee.id,
        correo: employee.correo,
        nombre: `${employee.nombres} ${employee.apellidos}`,
      }))
    })
  }
}
