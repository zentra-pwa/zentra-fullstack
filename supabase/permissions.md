# Supabase database permissions

## Trust boundary

The browser uses the Express API and must not query Supabase tables directly.
`anon` and `authenticated` have no application-table, sequence, or application
function access. The Express backend connects as the dedicated `zentra_app`
role; it is not `service_role`.

`zentra_app` deliberately has `BYPASSRLS`. RLS remains enabled on the existing
tables, but it does **not** isolate Zentra employees, supervisors, or HR users
for queries made through this role. Express must authorize every request by
user, role, and department. That API authorization is not tested by SQL grants
and requires API tests when those endpoints are implemented.

The migrations are run as `postgres` in the Supabase project. Default
privileges for that owner are tightened and `api.auto_expose_new_tables` is
disabled. New objects must receive explicit grants in a migration. No default
privileges are granted to `zentra_app`; future tables, sequences, and functions
remain closed until explicitly granted. PostgreSQL 16 may record the role
creator as a member of the new role. This creator-side membership is left
intact and does not grant memberships or extra privileges to `zentra_app`;
the migration fails if `zentra_app` is itself a member of another role.
The function default revocation from
`PUBLIC` applies to future functions created by `postgres` (including future
extension functions created under that owner); such objects must be reviewed
and granted explicitly if they need public execution. Existing extension and
managed functions are not changed by these migrations.

## Runtime permission matrix

The v6 dictionary and the role matrix supplied by the product owner establish
the following maximum operations available to Express. `zentra_app` is one
shared database role, not one role per Zentra user:

| Table | Runtime SQL grants | Express must enforce |
| --- | --- | --- |
| `organizacion` | `SELECT`, `UPDATE` | Only RR. HH. may change organization parameters; expose only appropriate configuration fields. |
| `jornada`, `ubicacion_trabajo` | `SELECT`, `INSERT`, `UPDATE` | RR. HH. manages schedules and locations; employees/supervisors only see relevant records. |
| `jornada_dia` | `SELECT`, `INSERT`, `UPDATE`, `DELETE` | RR. HH. manages days in a schedule; Express limits removal to authorized schedule edits. |
| `departamento`, `cargo` | `SELECT`, `INSERT`, `UPDATE` | RR. HH. manages organizational structure; do not expose salary columns except to authorized HR endpoints. |
| `empleado` | `SELECT`, `INSERT`, `UPDATE` | Employees may edit only allowed profile fields; only RR. HH. may create/change employment records. No self-assigned role, position, schedule, or termination. |
| `usuario` | `SELECT`, `INSERT`, `UPDATE` | Restrict account/role administration to RR. HH.; self-service auth flows may change only their permitted credential/privacy fields. Never expose hashes. |
| `token_cuenta` | `SELECT`, `INSERT`, `UPDATE`, `DELETE` | Restrict issuance/use to secure account flows; purge physical records only after the retention period. Never expose hashes or raw tokens. |
| `sesion` | `SELECT`, `DELETE`, `INSERT` on `empleado_id`, `UPDATE` on `ultima_actividad_en`, `revocada_en`, `motivo_revocacion` | Express creates/validates/revokes sessions; absolute expiry is fixed at creation; physical deletion is only for retention-controlled purge. |
| `sesion_refresh_token` | `SELECT`, `INSERT` on `token_hash`/`sesion_id`, `UPDATE` on `rotado_en` | Express stores only refresh-token hashes and marks prior hashes as rotated. Direct deletion is not granted; session purge cascades its token history. |
| `escala_vacaciones`, `feriado`, `tipo_permiso` | `SELECT`, `INSERT`, `UPDATE` | RR. HH. maintains reference rules. |
| `saldo_vacaciones` | `SELECT`, `INSERT`, `UPDATE` | Create periods idempotently by employee and service period; scope reads and updates to approved HR/workflow operations. |
| `ajuste_saldo` | `SELECT`, `INSERT` | Only RR. HH. may append a justified adjustment. No update or deletion. |
| `solicitud` | `SELECT`, `INSERT`, `UPDATE` | Employees create/cancel only their own eligible pending requests; supervisors and HR transition only requests in their approval stage. |
| `decision_solicitud`, `decision_hora_extra` | `SELECT`, `INSERT` | Insert a decision only at the caller's authorized level. Decisions are not overwritten or deleted. |
| `hora_extra` | `SELECT`, `INSERT`, `UPDATE` | Employees report/cancel their own eligible records; supervisor and HR act only at their approval stage. |
| `documento_respaldo` | `SELECT`, `INSERT`, `DELETE` | Enforce ownership/team/HR access; allow removal only in the approved flow. Serve files through private storage and short-lived signed URLs. Deleting the SQL metadata row does not delete the object from Storage. |
| `marcaje` | `SELECT`, `INSERT` | Employees read only their marks; inserts are fully validated and contain final sync state. No later update/deletion. |
| `asistencia_dia` | `SELECT`, `INSERT`, `UPDATE` | Employee/team/HR read scope and recalculation/adjustment authorization belong in Express. |
| `incidencia` | `SELECT`, `INSERT`, `UPDATE` | Scope reads and reviews to the assigned supervisor or HR; preserve the detected record. |
| `notificacion` | `SELECT`, `INSERT`, `UPDATE` on `leida_en`, `correo_enviado_en`, `correo_error` only | A recipient may mark only their own notification read; delivery worker updates email status. |
| `auditoria` | `SELECT`, `INSERT` | Only HR may read through the API; application writes are append-only. |

`SELECT` is granted on all 24 tables to the backend role to support those
different API flows. Consequently, Express must use field projections and
authorization filters; for example, omit salary, credential, token, personal,
and employment-termination fields from responses that are not authorized.
The SQL grants do not enforce per-user, per-role, per-department, or
per-column response visibility (except the limited notification `UPDATE`).

`USAGE` is granted only on sequences that generate IDs for tables with an
allowed insert, including `saldo_vacaciones_id_seq`. `zentra_app` receives
`USAGE` on the existing public enums for typed data operations.

`DELETE` is granted only on `jornada_dia`, `token_cuenta`, and
`documento_respaldo`, plus `sesion` for the retention-controlled session
purge. Express must check the schedule-edit, expiry/retention, or attachment
ownership/draft conditions before issuing those deletes.
Deleting `documento_respaldo` metadata alone does not remove its Storage object;
the endpoint must coordinate that operation and handle failures/orphan cleanup.
No `DELETE` is granted on any other application table. `TRUNCATE`, `MAINTAIN`,
`REFERENCES`, and `TRIGGER` are not granted to `zentra_app`. The `marcaje`
unique constraint on `id_cliente` continues to provide idempotency. The
database trigger on `auditoria` rejects `UPDATE` and `DELETE`, independently
of the runtime grants.

## Employee data rules enforced by the database

- `empleado.correo` is stored lowercase and trimmed
  (`ck_empleado_correo_normalizado`). Express normalizes it with the shared
  `emailSchema`; lookups compare the column directly.
- `empleado.remoto` (boolean, default `false`) marks remote employees. A remote
  employee has no work location: `ck_empleado_remoto_sin_ubicacion` requires
  `ubicacion_id IS NULL` when `remoto` is true. The table-level `INSERT`/`UPDATE`
  grants already cover the column.
- `escala_vacaciones` is seeded by migration with the reference scale (12 months
  -> 14 days, 60 months -> 18 days). The values stay "referential" until HR
  confirms them against article 177 of the Labor Code.

## Bulk employee import

The import endpoints (`/api/employees/import/*`, RR. HH. only) write to
`empleado`, `saldo_vacaciones` and `auditoria` in one transaction as `zentra_app`
using the grants it already has; no new grants are needed. Each created employee
gets one `auditoria` row (`accion = 'crear'`, `origen = 'importacion_excel'`).
Those rows must not contain `documento_identidad`, phone, address or birth date,
because `auditoria` is append-only. `usuario` rows are created by account
activation, and by `backend/src/scripts/create-rrhh.ts` for the first RR. HH.
accounts (`auditoria.origen = 'script_create_rrhh'`).

## Sessions and refresh-token history

`sesion` is one login session per device/browser and references
`usuario.empleado_id`. It records creation, last activity, absolute expiry
(seven days by default), and optional revocation time/reason. Express enforces
the role-specific inactivity limit using the current account role: 30 minutes
for RR. HH. and eight hours for employees/supervisors. Role changes must revoke
the employee's sessions so authorization cannot rely on stale role claims.
When a request detects an inactivity or absolute timeout, Express can persist
the revocation with `inactivity_timeout` or `absolute_timeout`; the recorded
revocation time should be the effective expiry time so the 30-day retention
period is measured from when the session became invalid.

`sesion_refresh_token` stores one SHA-256 hash per issued opaque refresh token,
never the raw token. A partial unique index allows only one unrotated token per
session. Rotation marks the old hash and inserts the new one in one transaction;
the retained hash history lets Express distinguish a previously rotated token
replay from an unknown token. The session's absolute expiry also caps every
refresh token, so expiry is not duplicated on each token row. Deleting a
session cascades to its token hashes after retention.

The backend implements login, access-token verification, refresh rotation,
logout, and ownership-scoped session listing/revocation. The API tests cover
HTTP behavior and service policies with repository doubles; these SQL tests
cover schema constraints and grants, not end-to-end execution against
`zentra_app`. Account activation and password-reset delivery are implemented;
the external purge cron remains unimplemented. The retention purge must remove
a session only after its effective expiry or revocation plus 30 days.

## Pending human approval

The supplied matrix describes expected CRUD operations but leaves some details
open. Before adding broader permissions, HR/product and security reviewers
should decide:

- The document schema requires each `documento_respaldo` row to refer to a
  request or overtime record; it has no draft/staging state. The API must
  define how an attachment can be deleted before submission and must remove
  both metadata and the associated private Storage object safely.
- Physical token/session purging must be retention-filtered. The current
  `zentra_app` session `DELETE` grant is table-wide, so Express must restrict
  deletes to the protected purge flow and the 30-day retention condition.
  A separate maintenance role or a narrowly scoped database function would
  reduce the impact of a compromised API credential.

The dictionary also describes domain constraints such as `radio_m` between
10 and 5000 and non-zero `ajuste_saldo.dias` that are not all present in the
base migration. They are schema-validation work, separate from these grants.

## Provisioning the login password

No password is stored in migrations, the repository, or seed data. After
applying migrations in each environment, an authorized administrator connects
through the environment's secure database administration channel and runs
`\password zentra_app` in `psql`. Enter the environment-specific value at the
interactive prompt, sourced from the approved development/prod secret manager.
Do not pass it in SQL, a command-line argument, a checked-in file, or logs.
Configure the backend's connection credential through its existing secret
management mechanism.

## Migration history reader role

`zentra_migrations_ro` is created by
`20261212000000_create_migrations_reader_role.sql`. It exists only so that
`scripts/check-migrations.sh` can compare the migration history of an
environment with `supabase/migrations` without write access.

- It can log in and connect to `postgres`, has `USAGE` on the
  `supabase_migrations` schema and `SELECT` on
  `supabase_migrations.schema_migrations`. It has no other privileges, no
  `BYPASSRLS`, and no role memberships (the migration fails otherwise).
- `default_transaction_read_only = on` is set on the role as a second barrier.
- It cannot read application tables such as `public.usuario`.
- It is not used by the backend, which keeps connecting as `zentra_app`.

Like `zentra_app`, it has no password in the migration. Provision it per
environment after applying the migration, with the same restrictions as above
(the value comes from the secret manager, never from SQL text, arguments,
checked-in files, or logs). The password must be alphanumeric. When connecting
through the Supabase pooler the user is `zentra_migrations_ro.<project-ref>`.
Verify the grants with `has_table_privilege` and `has_schema_privilege`; do not
run test writes against production.
