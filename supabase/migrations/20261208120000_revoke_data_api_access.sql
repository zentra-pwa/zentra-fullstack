-- Remove the base migration's broad Data API grants from the application schema.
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
FROM anon, authenticated;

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
FROM anon, authenticated;

REVOKE CREATE ON SCHEMA public FROM anon, authenticated;

-- These application functions are trigger/event-trigger callbacks, not RPCs.
REVOKE ALL PRIVILEGES ON FUNCTION public.fn_sin_autodecision()
  FROM PUBLIC, anon, authenticated;
REVOKE ALL PRIVILEGES ON FUNCTION public.rls_auto_enable()
  FROM PUBLIC, anon, authenticated;

-- Supabase applies these defaults to objects created by postgres. The CLI
-- auto-exposure setting is disabled as well; future application objects must
-- receive explicit grants in their migration.
ALTER DEFAULT PRIVILEGES FOR ROLE postgres IN SCHEMA public
  REVOKE ALL ON TABLES FROM anon, authenticated;
ALTER DEFAULT PRIVILEGES FOR ROLE postgres IN SCHEMA public
  REVOKE ALL ON SEQUENCES FROM anon, authenticated;
ALTER DEFAULT PRIVILEGES FOR ROLE postgres
  REVOKE EXECUTE ON FUNCTIONS FROM PUBLIC;
ALTER DEFAULT PRIVILEGES FOR ROLE postgres
  REVOKE EXECUTE ON FUNCTIONS FROM anon, authenticated;
