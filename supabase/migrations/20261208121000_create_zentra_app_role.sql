DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_catalog.pg_roles WHERE rolname = 'zentra_app') THEN
    EXECUTE 'CREATE ROLE zentra_app LOGIN NOINHERIT NOBYPASSRLS NOSUPERUSER NOCREATEDB NOCREATEROLE NOREPLICATION';
  END IF;
END
$$;

-- Do not set a password here. Provision it independently in each environment.
ALTER ROLE zentra_app
  LOGIN
  NOINHERIT
  BYPASSRLS;

DO $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM pg_catalog.pg_roles
    WHERE rolname = 'zentra_app'
      AND (rolsuper OR rolcreatedb OR rolcreaterole OR rolreplication)
  ) THEN
    RAISE EXCEPTION 'zentra_app must not have superuser, database, role, or replication privileges';
  END IF;

  IF EXISTS (
    SELECT 1 FROM pg_catalog.pg_auth_members
    WHERE member = 'zentra_app'::regrole
  ) THEN
    RAISE EXCEPTION 'zentra_app must not be a member of another role';
  END IF;
END
$$;

GRANT CONNECT ON DATABASE postgres TO zentra_app;
GRANT USAGE ON SCHEMA public TO zentra_app;
REVOKE CREATE ON SCHEMA public FROM zentra_app;

-- Clear any pre-existing direct grants on the current application tables.
REVOKE ALL PRIVILEGES ON TABLE
  public.ajuste_saldo,
  public.asistencia_dia,
  public.auditoria,
  public.cargo,
  public.decision_hora_extra,
  public.decision_solicitud,
  public.departamento,
  public.documento_respaldo,
  public.empleado,
  public.escala_vacaciones,
  public.feriado,
  public.hora_extra,
  public.incidencia,
  public.jornada,
  public.jornada_dia,
  public.marcaje,
  public.notificacion,
  public.organizacion,
  public.saldo_vacaciones,
  public.solicitud,
  public.tipo_permiso,
  public.token_cuenta,
  public.ubicacion_trabajo,
  public.usuario
FROM zentra_app;

REVOKE ALL PRIVILEGES ON SEQUENCE
  public.ajuste_saldo_id_seq,
  public.asistencia_dia_id_seq,
  public.auditoria_id_seq,
  public.cargo_id_seq,
  public.departamento_id_seq,
  public.documento_respaldo_id_seq,
  public.empleado_id_seq,
  public.hora_extra_id_seq,
  public.incidencia_id_seq,
  public.jornada_id_seq,
  public.marcaje_id_seq,
  public.notificacion_id_seq,
  public.saldo_vacaciones_id_seq,
  public.solicitud_id_seq,
  public.tipo_permiso_id_seq,
  public.token_cuenta_id_seq,
  public.ubicacion_trabajo_id_seq
FROM zentra_app;

GRANT SELECT ON TABLE
  public.ajuste_saldo,
  public.asistencia_dia,
  public.auditoria,
  public.cargo,
  public.decision_hora_extra,
  public.decision_solicitud,
  public.departamento,
  public.documento_respaldo,
  public.empleado,
  public.escala_vacaciones,
  public.feriado,
  public.hora_extra,
  public.incidencia,
  public.jornada,
  public.jornada_dia,
  public.marcaje,
  public.notificacion,
  public.organizacion,
  public.saldo_vacaciones,
  public.solicitud,
  public.tipo_permiso,
  public.token_cuenta,
  public.ubicacion_trabajo,
  public.usuario
TO zentra_app;

-- Organization configuration is maintained by HR.
GRANT UPDATE ON TABLE public.organizacion TO zentra_app;
GRANT INSERT, UPDATE ON TABLE public.jornada TO zentra_app;
GRANT INSERT, UPDATE ON TABLE public.jornada_dia TO zentra_app;
GRANT INSERT, UPDATE ON TABLE public.ubicacion_trabajo TO zentra_app;
GRANT INSERT, UPDATE ON TABLE public.departamento TO zentra_app;
GRANT INSERT, UPDATE ON TABLE public.cargo TO zentra_app;
GRANT INSERT, UPDATE ON TABLE public.escala_vacaciones TO zentra_app;
GRANT INSERT, UPDATE ON TABLE public.feriado TO zentra_app;
GRANT INSERT, UPDATE ON TABLE public.tipo_permiso TO zentra_app;

-- Employee lifecycle is soft deactivation; hard deletion is not permitted.
GRANT INSERT, UPDATE ON TABLE public.empleado TO zentra_app;
GRANT INSERT, UPDATE ON TABLE public.usuario TO zentra_app;
GRANT INSERT, UPDATE ON TABLE public.token_cuenta TO zentra_app;

-- Vacation history is adjusted by appending an adjustment record. Balances
-- can be created idempotently per employee/service period and updated by
-- approved workflows.
GRANT INSERT ON TABLE public.ajuste_saldo TO zentra_app;
GRANT INSERT, UPDATE ON TABLE public.saldo_vacaciones TO zentra_app;

-- Request and overtime state transitions are authorized in Express.
GRANT INSERT, UPDATE ON TABLE public.solicitud TO zentra_app;
GRANT INSERT ON TABLE public.decision_solicitud TO zentra_app;
GRANT INSERT, UPDATE ON TABLE public.hora_extra TO zentra_app;
GRANT INSERT ON TABLE public.decision_hora_extra TO zentra_app;
GRANT INSERT ON TABLE public.documento_respaldo TO zentra_app;
GRANT DELETE ON TABLE public.documento_respaldo TO zentra_app;
GRANT DELETE ON TABLE public.jornada_dia TO zentra_app;
GRANT DELETE ON TABLE public.token_cuenta TO zentra_app;

-- Accepted marks are inserted in their final state and are never updated later.
GRANT INSERT ON TABLE public.marcaje TO zentra_app;
GRANT INSERT, UPDATE ON TABLE public.asistencia_dia TO zentra_app;
GRANT INSERT, UPDATE ON TABLE public.incidencia TO zentra_app;
GRANT INSERT ON TABLE public.notificacion TO zentra_app;
GRANT UPDATE (leida_en, correo_enviado_en, correo_error)
  ON TABLE public.notificacion TO zentra_app;

-- Audit reads are required by HR reporting; writes are append-only.
GRANT INSERT ON TABLE public.auditoria TO zentra_app;

GRANT USAGE ON SEQUENCE
  public.ajuste_saldo_id_seq,
  public.asistencia_dia_id_seq,
  public.empleado_id_seq,
  public.cargo_id_seq,
  public.departamento_id_seq,
  public.documento_respaldo_id_seq,
  public.hora_extra_id_seq,
  public.incidencia_id_seq,
  public.jornada_id_seq,
  public.marcaje_id_seq,
  public.notificacion_id_seq,
  public.solicitud_id_seq,
  public.saldo_vacaciones_id_seq,
  public.tipo_permiso_id_seq,
  public.token_cuenta_id_seq,
  public.ubicacion_trabajo_id_seq,
  public.auditoria_id_seq
TO zentra_app;

REVOKE ALL PRIVILEGES ON FUNCTION public.fn_sin_autodecision()
  FROM zentra_app;
REVOKE ALL PRIVILEGES ON FUNCTION public.rls_auto_enable()
  FROM zentra_app;

GRANT USAGE ON TYPE
  public.clasificacion_hora_extra,
  public.decision_nivel,
  public.duracion_permiso,
  public.estado_aprobacion,
  public.estado_asistencia,
  public.estado_empleado,
  public.estado_geolocalizacion,
  public.estado_incidencia,
  public.estado_solicitud,
  public.estado_sync,
  public.motivo_baja,
  public.nivel_decision,
  public.origen_marcaje,
  public.proposito_token,
  public.rol_usuario,
  public.tipo_incidencia,
  public.tipo_marcaje,
  public.tipo_notificacion,
  public.tipo_solicitud
TO zentra_app;
