CREATE EXTENSION IF NOT EXISTS pgtap WITH SCHEMA extensions;

BEGIN;

SELECT extensions.no_plan();

SELECT extensions.ok(
  EXISTS (SELECT 1 FROM pg_catalog.pg_roles WHERE rolname = 'zentra_app'),
  'zentra_app exists'
);
SELECT extensions.ok(
  (SELECT rolcanlogin AND NOT rolinherit AND rolbypassrls
      AND NOT rolsuper AND NOT rolcreatedb AND NOT rolcreaterole
      AND NOT rolreplication
   FROM pg_catalog.pg_roles WHERE rolname = 'zentra_app'),
  'zentra_app has LOGIN, NOINHERIT, BYPASSRLS and no elevated role attributes'
);
SELECT extensions.ok(
  NOT EXISTS (
    SELECT 1 FROM pg_catalog.pg_auth_members
    WHERE member = 'zentra_app'::regrole
  ),
  'zentra_app is not a member of another role'
);
SELECT extensions.ok(
  (SELECT count(*) = 24
   FROM pg_catalog.pg_class c
   JOIN pg_catalog.pg_namespace n ON n.oid = c.relnamespace
   WHERE n.nspname = 'public' AND c.relkind IN ('r', 'p')
     AND c.relname IN (
       'ajuste_saldo', 'asistencia_dia', 'auditoria', 'cargo',
       'decision_hora_extra', 'decision_solicitud', 'departamento',
       'documento_respaldo', 'empleado', 'escala_vacaciones', 'feriado',
       'hora_extra', 'incidencia', 'jornada', 'jornada_dia', 'marcaje',
       'notificacion', 'organizacion', 'saldo_vacaciones', 'solicitud',
       'tipo_permiso', 'token_cuenta', 'ubicacion_trabajo', 'usuario'
     )),
  'all 24 expected application tables exist'
);
SELECT extensions.ok(
  (SELECT count(*) = 17
   FROM pg_catalog.pg_class c
   JOIN pg_catalog.pg_namespace n ON n.oid = c.relnamespace
   WHERE n.nspname = 'public' AND c.relkind = 'S'),
  'all 17 expected application sequences exist'
);

SELECT extensions.ok(c.relrowsecurity,
  format('RLS remains enabled on public.%s', c.relname))
FROM pg_catalog.pg_class c
JOIN pg_catalog.pg_namespace n ON n.oid = c.relnamespace
WHERE n.nspname = 'public' AND c.relkind IN ('r', 'p')
  AND c.relname IN (
    'ajuste_saldo', 'asistencia_dia', 'auditoria', 'cargo',
    'decision_hora_extra', 'decision_solicitud', 'departamento',
    'documento_respaldo', 'empleado', 'escala_vacaciones', 'feriado',
    'hora_extra', 'incidencia', 'jornada', 'jornada_dia', 'marcaje',
    'notificacion', 'organizacion', 'saldo_vacaciones', 'solicitud',
    'tipo_permiso', 'token_cuenta', 'ubicacion_trabajo', 'usuario'
  )
ORDER BY c.relname;

SELECT extensions.ok(
  NOT has_table_privilege('anon', c.oid, 'SELECT')
  AND NOT has_table_privilege('anon', c.oid, 'INSERT')
  AND NOT has_table_privilege('anon', c.oid, 'UPDATE')
  AND NOT has_table_privilege('anon', c.oid, 'DELETE')
  AND NOT has_table_privilege('anon', c.oid, 'TRUNCATE')
  AND NOT has_table_privilege('anon', c.oid, 'REFERENCES')
  AND NOT has_table_privilege('anon', c.oid, 'TRIGGER')
  AND NOT has_table_privilege('anon', c.oid, 'MAINTAIN')
  AND NOT has_table_privilege('authenticated', c.oid, 'SELECT')
  AND NOT has_table_privilege('authenticated', c.oid, 'INSERT')
  AND NOT has_table_privilege('authenticated', c.oid, 'UPDATE')
  AND NOT has_table_privilege('authenticated', c.oid, 'DELETE')
  AND NOT has_table_privilege('authenticated', c.oid, 'TRUNCATE')
  AND NOT has_table_privilege('authenticated', c.oid, 'REFERENCES')
  AND NOT has_table_privilege('authenticated', c.oid, 'TRIGGER')
  AND NOT has_table_privilege('authenticated', c.oid, 'MAINTAIN'),
  format('anon/authenticated have no table access to public.%s', c.relname)
)
FROM pg_catalog.pg_class c
JOIN pg_catalog.pg_namespace n ON n.oid = c.relnamespace
WHERE n.nspname = 'public' AND c.relkind IN ('r', 'p')
  AND c.relname IN (
    'ajuste_saldo', 'asistencia_dia', 'auditoria', 'cargo',
    'decision_hora_extra', 'decision_solicitud', 'departamento',
    'documento_respaldo', 'empleado', 'escala_vacaciones', 'feriado',
    'hora_extra', 'incidencia', 'jornada', 'jornada_dia', 'marcaje',
    'notificacion', 'organizacion', 'saldo_vacaciones', 'solicitud',
    'tipo_permiso', 'token_cuenta', 'ubicacion_trabajo', 'usuario'
  )
ORDER BY c.relname;

SELECT extensions.ok(
  has_table_privilege('zentra_app', c.oid, 'SELECT'),
  format('zentra_app can SELECT public.%s', c.relname)
)
FROM pg_catalog.pg_class c
JOIN pg_catalog.pg_namespace n ON n.oid = c.relnamespace
WHERE n.nspname = 'public' AND c.relkind IN ('r', 'p')
  AND c.relname IN (
    'ajuste_saldo', 'asistencia_dia', 'auditoria', 'cargo',
    'decision_hora_extra', 'decision_solicitud', 'departamento',
    'documento_respaldo', 'empleado', 'escala_vacaciones', 'feriado',
    'hora_extra', 'incidencia', 'jornada', 'jornada_dia', 'marcaje',
    'notificacion', 'organizacion', 'saldo_vacaciones', 'solicitud',
    'tipo_permiso', 'token_cuenta', 'ubicacion_trabajo', 'usuario'
  )
ORDER BY c.relname;

SELECT extensions.ok(
  has_table_privilege('zentra_app', c.oid, 'INSERT')
    = (c.relname <> 'organizacion'),
  format('zentra_app INSERT grant is explicit on public.%s', c.relname)
)
FROM pg_catalog.pg_class c
JOIN pg_catalog.pg_namespace n ON n.oid = c.relnamespace
WHERE n.nspname = 'public' AND c.relkind IN ('r', 'p')
  AND c.relname IN (
    'ajuste_saldo', 'asistencia_dia', 'auditoria', 'cargo',
    'decision_hora_extra', 'decision_solicitud', 'departamento',
    'documento_respaldo', 'empleado', 'escala_vacaciones', 'feriado',
    'hora_extra', 'incidencia', 'jornada', 'jornada_dia', 'marcaje',
    'notificacion', 'organizacion', 'saldo_vacaciones', 'solicitud',
    'tipo_permiso', 'token_cuenta', 'ubicacion_trabajo', 'usuario'
  )
ORDER BY c.relname;

SELECT extensions.ok(
  has_table_privilege('zentra_app', c.oid, 'UPDATE')
    = (c.relname IN (
      'organizacion', 'jornada', 'jornada_dia', 'ubicacion_trabajo',
      'departamento', 'cargo', 'empleado', 'usuario', 'token_cuenta',
      'escala_vacaciones', 'saldo_vacaciones', 'feriado', 'tipo_permiso',
      'solicitud', 'hora_extra', 'asistencia_dia', 'incidencia'
    )),
  format('zentra_app UPDATE grant is explicit on public.%s', c.relname)
)
FROM pg_catalog.pg_class c
JOIN pg_catalog.pg_namespace n ON n.oid = c.relnamespace
WHERE n.nspname = 'public' AND c.relkind IN ('r', 'p')
  AND c.relname IN (
    'ajuste_saldo', 'asistencia_dia', 'auditoria', 'cargo',
    'decision_hora_extra', 'decision_solicitud', 'departamento',
    'documento_respaldo', 'empleado', 'escala_vacaciones', 'feriado',
    'hora_extra', 'incidencia', 'jornada', 'jornada_dia', 'marcaje',
    'notificacion', 'organizacion', 'saldo_vacaciones', 'solicitud',
    'tipo_permiso', 'token_cuenta', 'ubicacion_trabajo', 'usuario'
  )
ORDER BY c.relname;

SELECT extensions.ok(
  has_table_privilege('zentra_app', c.oid, 'DELETE')
    = (c.relname IN ('documento_respaldo', 'jornada_dia', 'token_cuenta'))
  AND NOT has_table_privilege('zentra_app', c.oid, 'TRUNCATE')
  AND NOT has_table_privilege('zentra_app', c.oid, 'REFERENCES')
  AND NOT has_table_privilege('zentra_app', c.oid, 'TRIGGER')
  AND NOT has_table_privilege('zentra_app', c.oid, 'MAINTAIN'),
  format('zentra_app has no forbidden table privileges on public.%s', c.relname)
)
FROM pg_catalog.pg_class c
JOIN pg_catalog.pg_namespace n ON n.oid = c.relnamespace
WHERE n.nspname = 'public' AND c.relkind IN ('r', 'p')
  AND c.relname IN (
    'ajuste_saldo', 'asistencia_dia', 'auditoria', 'cargo',
    'decision_hora_extra', 'decision_solicitud', 'departamento',
    'documento_respaldo', 'empleado', 'escala_vacaciones', 'feriado',
    'hora_extra', 'incidencia', 'jornada', 'jornada_dia', 'marcaje',
    'notificacion', 'organizacion', 'saldo_vacaciones', 'solicitud',
    'tipo_permiso', 'token_cuenta', 'ubicacion_trabajo', 'usuario'
  )
ORDER BY c.relname;

SELECT extensions.ok(
  NOT has_sequence_privilege('anon', c.oid, 'USAGE')
  AND NOT has_sequence_privilege('anon', c.oid, 'SELECT')
  AND NOT has_sequence_privilege('anon', c.oid, 'UPDATE')
  AND NOT has_sequence_privilege('authenticated', c.oid, 'USAGE')
  AND NOT has_sequence_privilege('authenticated', c.oid, 'SELECT')
  AND NOT has_sequence_privilege('authenticated', c.oid, 'UPDATE'),
  format('anon/authenticated have no sequence access to public.%s', c.relname)
)
FROM pg_catalog.pg_class c
JOIN pg_catalog.pg_namespace n ON n.oid = c.relnamespace
WHERE n.nspname = 'public' AND c.relkind = 'S'
ORDER BY c.relname;

SELECT extensions.ok(
  has_sequence_privilege('zentra_app', c.oid, 'USAGE')
    = (c.relname IN (
      'ajuste_saldo_id_seq', 'asistencia_dia_id_seq', 'auditoria_id_seq',
      'cargo_id_seq', 'departamento_id_seq', 'documento_respaldo_id_seq',
      'empleado_id_seq', 'hora_extra_id_seq', 'incidencia_id_seq',
      'jornada_id_seq', 'marcaje_id_seq', 'notificacion_id_seq',
      'saldo_vacaciones_id_seq', 'solicitud_id_seq', 'tipo_permiso_id_seq', 'token_cuenta_id_seq',
      'ubicacion_trabajo_id_seq'
    ))
  AND NOT has_sequence_privilege('zentra_app', c.oid, 'SELECT')
  AND NOT has_sequence_privilege('zentra_app', c.oid, 'UPDATE'),
  format('zentra_app sequence grants are explicit on public.%s', c.relname)
)
FROM pg_catalog.pg_class c
JOIN pg_catalog.pg_namespace n ON n.oid = c.relnamespace
WHERE n.nspname = 'public' AND c.relkind = 'S'
ORDER BY c.relname;

SELECT extensions.ok(
  NOT has_table_privilege('zentra_app', 'public.notificacion', 'UPDATE')
  AND has_column_privilege('zentra_app', 'public.notificacion', 'leida_en', 'UPDATE')
  AND has_column_privilege('zentra_app', 'public.notificacion', 'correo_enviado_en', 'UPDATE')
  AND has_column_privilege('zentra_app', 'public.notificacion', 'correo_error', 'UPDATE')
  AND NOT has_column_privilege('zentra_app', 'public.notificacion', 'destinatario_id', 'UPDATE')
  AND NOT has_column_privilege('zentra_app', 'public.notificacion', 'mensaje', 'UPDATE'),
  'notification updates are limited to read and email delivery status fields'
);

SELECT extensions.ok(
  NOT has_function_privilege('anon', 'public.fn_sin_autodecision()', 'EXECUTE')
  AND NOT has_function_privilege('authenticated', 'public.fn_sin_autodecision()', 'EXECUTE')
  AND NOT has_function_privilege('anon', 'public.rls_auto_enable()', 'EXECUTE')
  AND NOT has_function_privilege('authenticated', 'public.rls_auto_enable()', 'EXECUTE')
  AND NOT has_function_privilege('zentra_app', 'public.fn_sin_autodecision()', 'EXECUTE')
  AND NOT has_function_privilege('zentra_app', 'public.rls_auto_enable()', 'EXECUTE')
  AND NOT has_function_privilege('anon', 'public.reject_auditoria_mutation()', 'EXECUTE')
  AND NOT has_function_privilege('authenticated', 'public.reject_auditoria_mutation()', 'EXECUTE')
  AND NOT has_function_privilege('zentra_app', 'public.reject_auditoria_mutation()', 'EXECUTE'),
  'application trigger functions are not directly executable through Data API/runtime'
);
SELECT extensions.ok(
  NOT has_schema_privilege('anon', 'public', 'CREATE')
  AND NOT has_schema_privilege('authenticated', 'public', 'CREATE'),
  'Data API roles cannot create objects in public'
);

-- New objects created by the migrations owner must remain closed by default.
CREATE TABLE public._zentra_permissions_future_table_test (id integer);
SELECT extensions.ok(
  NOT has_table_privilege('anon', 'public._zentra_permissions_future_table_test', 'SELECT')
  AND NOT has_table_privilege('anon', 'public._zentra_permissions_future_table_test', 'INSERT')
  AND NOT has_table_privilege('anon', 'public._zentra_permissions_future_table_test', 'UPDATE')
  AND NOT has_table_privilege('anon', 'public._zentra_permissions_future_table_test', 'DELETE')
  AND NOT has_table_privilege('authenticated', 'public._zentra_permissions_future_table_test', 'SELECT')
  AND NOT has_table_privilege('authenticated', 'public._zentra_permissions_future_table_test', 'INSERT')
  AND NOT has_table_privilege('authenticated', 'public._zentra_permissions_future_table_test', 'UPDATE')
  AND NOT has_table_privilege('authenticated', 'public._zentra_permissions_future_table_test', 'DELETE')
  AND NOT has_table_privilege('zentra_app', 'public._zentra_permissions_future_table_test', 'SELECT'),
  'future public tables are not auto-exposed to Data API/runtime roles'
);
DROP TABLE public._zentra_permissions_future_table_test;

CREATE SEQUENCE public._zentra_permissions_future_sequence_test;
SELECT extensions.ok(
  NOT has_sequence_privilege('anon', 'public._zentra_permissions_future_sequence_test', 'USAGE')
  AND NOT has_sequence_privilege('anon', 'public._zentra_permissions_future_sequence_test', 'SELECT')
  AND NOT has_sequence_privilege('anon', 'public._zentra_permissions_future_sequence_test', 'UPDATE')
  AND NOT has_sequence_privilege('authenticated', 'public._zentra_permissions_future_sequence_test', 'USAGE')
  AND NOT has_sequence_privilege('authenticated', 'public._zentra_permissions_future_sequence_test', 'SELECT')
  AND NOT has_sequence_privilege('authenticated', 'public._zentra_permissions_future_sequence_test', 'UPDATE')
  AND NOT has_sequence_privilege('zentra_app', 'public._zentra_permissions_future_sequence_test', 'USAGE'),
  'future public sequences are not auto-exposed to Data API/runtime roles'
);
DROP SEQUENCE public._zentra_permissions_future_sequence_test;

CREATE FUNCTION public._zentra_permissions_future_function_test()
RETURNS integer LANGUAGE sql AS 'SELECT 1';
SELECT extensions.ok(
  NOT has_function_privilege('anon', 'public._zentra_permissions_future_function_test()', 'EXECUTE')
  AND NOT has_function_privilege('authenticated', 'public._zentra_permissions_future_function_test()', 'EXECUTE')
  AND NOT has_function_privilege('zentra_app', 'public._zentra_permissions_future_function_test()', 'EXECUTE'),
  'future public functions are not auto-exposed to Data API/runtime roles'
);
DROP FUNCTION public._zentra_permissions_future_function_test();

SELECT extensions.ok(
  EXISTS (SELECT 1 FROM public.empleado),
  'local seed supplies an employee row for runtime insert checks'
);

-- The test runner may have ADMIN but not SET membership in PostgreSQL 16+.
-- This membership is transaction-scoped and removed by the final ROLLBACK.
DO $$
BEGIN
  EXECUTE format('GRANT zentra_app TO %I WITH SET TRUE', current_user);
END
$$;

SET LOCAL ROLE zentra_app;

INSERT INTO public.auditoria (actor_id, accion, entidad, entidad_id, origen)
VALUES (NULL, 'permissions_test_insert', 'test', 'permissions', 'pgTAP');

INSERT INTO public.ajuste_saldo (saldo_id, dias, motivo, ajustado_por)
SELECT id, 1, 'permissions test', empleado_id
FROM public.saldo_vacaciones
ORDER BY id
LIMIT 1;

INSERT INTO public.saldo_vacaciones (
  empleado_id, periodo_inicio, dias_correspondientes
)
SELECT id, DATE '2099-01-01', 14
FROM public.empleado
ORDER BY id
LIMIT 1;

DELETE FROM public.jornada_dia
WHERE jornada_id = (SELECT min(id) FROM public.jornada)
  AND dia_semana = 5;

DELETE FROM public.token_cuenta WHERE id = 1;
DELETE FROM public.documento_respaldo WHERE id = 1;

INSERT INTO public.marcaje (
  id_cliente, empleado_id, tipo, hora_dispositivo, origen, estado_sync,
  fecha_jornada, estado_geolocalizacion
)
SELECT '00000000-0000-4000-8000-000000000099', id, 'entrada',
  now(), 'en_linea', 'sincronizado', current_date, 'no_requerida'
FROM public.empleado
ORDER BY id
LIMIT 1;

INSERT INTO public.empleado (
  nombres, apellidos, correo, documento_identidad, cargo_id,
  fecha_ingreso, jornada_id, estado
)
SELECT 'Permisos', 'Prueba', 'permissions-test@example.test', '99999999999',
  (SELECT id FROM public.cargo ORDER BY id LIMIT 1),
  current_date,
  (SELECT id FROM public.jornada ORDER BY id LIMIT 1),
  'activo';

UPDATE public.empleado
SET estado = 'suspendido'
WHERE id = (SELECT min(id) FROM public.empleado);

UPDATE public.saldo_vacaciones
SET dias_reservados = dias_reservados
WHERE id = (SELECT min(id) FROM public.saldo_vacaciones);

UPDATE public.notificacion
SET leida_en = now()
WHERE id = (SELECT min(id) FROM public.notificacion);

DO $$
DECLARE
  row_count integer;
BEGIN
  SELECT count(*) INTO row_count
  FROM public.auditoria
  WHERE accion = 'permissions_test_insert' AND entidad_id = 'permissions';
  IF row_count <> 1 THEN
    RAISE EXCEPTION 'zentra_app could not read its inserted audit record';
  END IF;

  SELECT count(*) INTO row_count
  FROM public.marcaje
  WHERE id_cliente = '00000000-0000-4000-8000-000000000099';
  IF row_count <> 1 THEN
    RAISE EXCEPTION 'zentra_app could not read its inserted marcaje';
  END IF;

  SELECT count(*) INTO row_count
  FROM public.empleado
  WHERE correo = 'permissions-test@example.test' AND estado = 'activo';
  IF row_count <> 1 THEN
    RAISE EXCEPTION 'zentra_app could not insert an employee';
  END IF;

  SELECT count(*) INTO row_count
  FROM public.saldo_vacaciones
  WHERE empleado_id = (SELECT min(id) FROM public.empleado)
    AND periodo_inicio = DATE '2099-01-01';
  IF row_count <> 1 THEN
    RAISE EXCEPTION 'zentra_app could not insert a vacation balance';
  END IF;

  BEGIN
    UPDATE public.marcaje SET estado_sync = 'rechazado'
    WHERE id_cliente = '00000000-0000-4000-8000-000000000099';
    RAISE EXCEPTION 'zentra_app unexpectedly updated marcaje';
  EXCEPTION WHEN insufficient_privilege THEN
    NULL;
  END;
  BEGIN
    DELETE FROM public.marcaje
    WHERE id_cliente = '00000000-0000-4000-8000-000000000099';
    RAISE EXCEPTION 'zentra_app unexpectedly deleted marcaje';
  EXCEPTION WHEN insufficient_privilege THEN
    NULL;
  END;
  BEGIN
    EXECUTE 'TRUNCATE public.marcaje';
    RAISE EXCEPTION 'zentra_app unexpectedly truncated marcaje';
  EXCEPTION WHEN insufficient_privilege THEN
    NULL;
  END;
  BEGIN
    UPDATE public.auditoria SET accion = 'mutated'
    WHERE accion = 'permissions_test_insert' AND entidad_id = 'permissions';
    RAISE EXCEPTION 'zentra_app unexpectedly updated auditoria';
  EXCEPTION WHEN insufficient_privilege THEN
    NULL;
  END;
  BEGIN
    DELETE FROM public.auditoria
    WHERE accion = 'permissions_test_insert' AND entidad_id = 'permissions';
    RAISE EXCEPTION 'zentra_app unexpectedly deleted auditoria';
  EXCEPTION WHEN insufficient_privilege THEN
    NULL;
  END;
END
$$;

RESET ROLE;

SELECT extensions.ok(
  EXISTS (
    SELECT 1 FROM public.auditoria
    WHERE accion = 'permissions_test_insert' AND entidad_id = 'permissions'
  )
  AND EXISTS (
    SELECT 1 FROM public.marcaje
    WHERE id_cliente = '00000000-0000-4000-8000-000000000099'
      AND estado_sync = 'sincronizado'
  )
  AND EXISTS (
    SELECT 1 FROM public.empleado
    WHERE correo = 'permissions-test@example.test' AND estado = 'activo'
  )
  AND EXISTS (
    SELECT 1 FROM public.empleado
    WHERE id = (SELECT min(id) FROM public.empleado)
      AND estado = 'suspendido'
  )
  AND EXISTS (
    SELECT 1 FROM public.saldo_vacaciones
    WHERE periodo_inicio = DATE '2099-01-01'
  )
  AND NOT EXISTS (
    SELECT 1 FROM public.jornada_dia
    WHERE jornada_id = (SELECT min(id) FROM public.jornada)
      AND dia_semana = 5
  )
  AND NOT EXISTS (SELECT 1 FROM public.token_cuenta WHERE id = 1)
  AND NOT EXISTS (SELECT 1 FROM public.documento_respaldo WHERE id = 1),
  'zentra_app can write approved employee, balance, mark and audit records and delete selected records'
);
SELECT extensions.ok(true,
  'zentra_app cannot UPDATE/DELETE/TRUNCATE marcaje or UPDATE/DELETE auditoria; other deletes are explicitly scoped');

SELECT extensions.throws_ok(
  $$UPDATE public.auditoria SET accion = 'mutated'
    WHERE accion = 'permissions_test_insert' AND entidad_id = 'permissions'$$,
  '55000',
  'public.auditoria is append-only; UPDATE is not permitted',
  'database trigger rejects auditoria UPDATE'
);
SELECT extensions.throws_ok(
  $$DELETE FROM public.auditoria
    WHERE accion = 'permissions_test_insert' AND entidad_id = 'permissions'$$,
  '55000',
  'public.auditoria is append-only; DELETE is not permitted',
  'database trigger rejects auditoria DELETE'
);

SELECT * FROM extensions.finish();
ROLLBACK;
