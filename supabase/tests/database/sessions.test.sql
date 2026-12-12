CREATE EXTENSION IF NOT EXISTS pgtap WITH SCHEMA extensions;

BEGIN;

SELECT extensions.no_plan();

SELECT extensions.ok(
  to_regclass('public.sesion') IS NOT NULL
  AND to_regclass('public.sesion_refresh_token') IS NOT NULL,
  'session and refresh-token history tables exist'
);

SELECT extensions.ok(
  EXISTS (
    SELECT 1
    FROM pg_catalog.pg_attribute
    WHERE attrelid = 'public.sesion'::regclass
      AND attname = 'motivo_revocacion'
      AND atttypid = to_regtype('public.motivo_revocacion_sesion')
      AND NOT attisdropped
  )
  AND COALESCE(
    (
      SELECT array_agg(enumlabel::text ORDER BY enumsortorder)
        = ARRAY[
          'logout',
          'refresh_reuse',
          'password_change',
          'employee_deactivated',
          'role_changed',
          'admin',
          'inactivity_timeout',
          'absolute_timeout'
        ]::text[]
      FROM pg_catalog.pg_enum
      WHERE enumtypid = to_regtype('public.motivo_revocacion_sesion')
    ),
    false
  ),
  'session revocation reason uses the PostgreSQL enum with the supported values'
);

SELECT extensions.ok(
  (SELECT relrowsecurity
   FROM pg_catalog.pg_class
   WHERE oid = 'public.sesion'::regclass)
  AND (SELECT relrowsecurity
       FROM pg_catalog.pg_class
       WHERE oid = 'public.sesion_refresh_token'::regclass),
  'RLS remains enabled on both session tables'
);

SELECT extensions.ok(
  NOT EXISTS (
    SELECT 1 FROM pg_catalog.pg_policies
    WHERE schemaname = 'public'
      AND tablename IN ('sesion', 'sesion_refresh_token')
  ),
  'no per-user RLS policies are created for the BYPASSRLS runtime'
);

SELECT extensions.ok(
  NOT has_table_privilege('anon', 'public.sesion', 'SELECT')
  AND NOT has_table_privilege('anon', 'public.sesion', 'INSERT')
  AND NOT has_table_privilege('anon', 'public.sesion', 'UPDATE')
  AND NOT has_table_privilege('anon', 'public.sesion', 'DELETE')
  AND NOT has_table_privilege('authenticated', 'public.sesion', 'SELECT')
  AND NOT has_table_privilege('authenticated', 'public.sesion', 'INSERT')
  AND NOT has_table_privilege('authenticated', 'public.sesion', 'UPDATE')
  AND NOT has_table_privilege('authenticated', 'public.sesion', 'DELETE')
  AND NOT has_table_privilege('anon', 'public.sesion_refresh_token', 'SELECT')
  AND NOT has_table_privilege('anon', 'public.sesion_refresh_token', 'INSERT')
  AND NOT has_table_privilege('anon', 'public.sesion_refresh_token', 'UPDATE')
  AND NOT has_table_privilege('anon', 'public.sesion_refresh_token', 'DELETE')
  AND NOT has_table_privilege('authenticated', 'public.sesion_refresh_token', 'SELECT')
  AND NOT has_table_privilege('authenticated', 'public.sesion_refresh_token', 'INSERT')
  AND NOT has_table_privilege('authenticated', 'public.sesion_refresh_token', 'UPDATE')
  AND NOT has_table_privilege('authenticated', 'public.sesion_refresh_token', 'DELETE'),
  'Data API roles have no access to session data'
);

SELECT extensions.ok(
  has_table_privilege('zentra_app', 'public.sesion', 'SELECT')
  AND NOT has_table_privilege('zentra_app', 'public.sesion', 'INSERT')
  AND NOT has_table_privilege('zentra_app', 'public.sesion', 'UPDATE')
  AND has_table_privilege('zentra_app', 'public.sesion', 'DELETE')
  AND NOT has_table_privilege('zentra_app', 'public.sesion', 'TRUNCATE')
  AND NOT has_table_privilege('zentra_app', 'public.sesion', 'REFERENCES')
  AND NOT has_table_privilege('zentra_app', 'public.sesion', 'TRIGGER')
  AND NOT has_table_privilege('zentra_app', 'public.sesion', 'MAINTAIN')
  AND has_column_privilege('zentra_app', 'public.sesion', 'empleado_id', 'INSERT')
  AND NOT has_column_privilege('zentra_app', 'public.sesion', 'id', 'INSERT')
  AND has_column_privilege('zentra_app', 'public.sesion', 'ultima_actividad_en', 'UPDATE')
  AND has_column_privilege('zentra_app', 'public.sesion', 'revocada_en', 'UPDATE')
  AND has_column_privilege('zentra_app', 'public.sesion', 'motivo_revocacion', 'UPDATE')
  AND NOT has_column_privilege('zentra_app', 'public.sesion', 'expira_absoluta_en', 'UPDATE'),
  'zentra_app has only the required session columns'
);

SELECT extensions.ok(
  has_table_privilege('zentra_app', 'public.sesion_refresh_token', 'SELECT')
  AND NOT has_table_privilege('zentra_app', 'public.sesion_refresh_token', 'INSERT')
  AND NOT has_table_privilege('zentra_app', 'public.sesion_refresh_token', 'UPDATE')
  AND NOT has_table_privilege('zentra_app', 'public.sesion_refresh_token', 'DELETE')
  AND NOT has_table_privilege('zentra_app', 'public.sesion_refresh_token', 'TRUNCATE')
  AND NOT has_table_privilege('zentra_app', 'public.sesion_refresh_token', 'REFERENCES')
  AND NOT has_table_privilege('zentra_app', 'public.sesion_refresh_token', 'TRIGGER')
  AND NOT has_table_privilege('zentra_app', 'public.sesion_refresh_token', 'MAINTAIN')
  AND has_column_privilege('zentra_app', 'public.sesion_refresh_token', 'token_hash', 'INSERT')
  AND has_column_privilege('zentra_app', 'public.sesion_refresh_token', 'sesion_id', 'INSERT')
  AND NOT has_column_privilege('zentra_app', 'public.sesion_refresh_token', 'rotado_en', 'INSERT')
  AND has_column_privilege('zentra_app', 'public.sesion_refresh_token', 'rotado_en', 'UPDATE')
  AND NOT has_column_privilege('zentra_app', 'public.sesion_refresh_token', 'token_hash', 'UPDATE'),
  'zentra_app can rotate token history only through the intended columns'
);

SELECT extensions.ok(
  EXISTS (
    SELECT 1 FROM pg_catalog.pg_indexes
    WHERE schemaname = 'public'
      AND indexname = 'uq_sesion_refresh_token_actual'
      AND indexdef ILIKE '%UNIQUE%'
      AND indexdef ILIKE '%WHERE (rotado_en IS NULL)%'
  ),
  'only one unrotated refresh token can exist per session'
);

SELECT extensions.ok(
  NOT has_function_privilege('anon', 'public.guard_sesion_revocation()', 'EXECUTE')
  AND NOT has_function_privilege('authenticated', 'public.guard_sesion_revocation()', 'EXECUTE')
  AND NOT has_function_privilege('zentra_app', 'public.guard_sesion_revocation()', 'EXECUTE')
  AND NOT has_function_privilege('anon', 'public.guard_sesion_refresh_token_rotation()', 'EXECUTE')
  AND NOT has_function_privilege('authenticated', 'public.guard_sesion_refresh_token_rotation()', 'EXECUTE')
  AND NOT has_function_privilege('zentra_app', 'public.guard_sesion_refresh_token_rotation()', 'EXECUTE'),
  'refresh-token trigger function is not directly executable'
);

SELECT extensions.ok(
  EXISTS (SELECT 1 FROM public.usuario),
  'local seed supplies an account for session tests'
);

-- Grant transaction-scoped SET membership so the assertions exercise the
-- actual runtime grants without permanently changing role memberships.
DO $$
BEGIN
  EXECUTE format('GRANT zentra_app TO %I WITH SET TRUE', current_user);
END
$$;

SET LOCAL ROLE zentra_app;

WITH nueva_sesion AS (
  INSERT INTO public.sesion (empleado_id)
  SELECT empleado_id
  FROM public.usuario
  ORDER BY empleado_id
  LIMIT 1
  RETURNING id
)
INSERT INTO public.sesion_refresh_token (token_hash, sesion_id)
SELECT decode(repeat('11', 32), 'hex'), id
FROM nueva_sesion;

UPDATE public.sesion_refresh_token
SET rotado_en = now()
WHERE token_hash = decode(repeat('11', 32), 'hex');

INSERT INTO public.sesion_refresh_token (token_hash, sesion_id)
SELECT decode(repeat('22', 32), 'hex'), sesion_id
FROM public.sesion_refresh_token
WHERE token_hash = decode(repeat('11', 32), 'hex');

UPDATE public.sesion
SET ultima_actividad_en = now()
WHERE id = (
  SELECT sesion_id FROM public.sesion_refresh_token
  WHERE token_hash = decode(repeat('11', 32), 'hex')
);

UPDATE public.sesion
SET revocada_en = now(),
    motivo_revocacion = 'refresh_reuse'
WHERE id = (
  SELECT sesion_id FROM public.sesion_refresh_token
  WHERE token_hash = decode(repeat('11', 32), 'hex')
);

DO $$
DECLARE
  test_employee_id integer;
  inactivity_session_id uuid;
  absolute_session_id uuid;
BEGIN
  SELECT empleado_id
  INTO test_employee_id
  FROM public.usuario
  ORDER BY empleado_id
  LIMIT 1;

  INSERT INTO public.sesion (empleado_id)
  VALUES (test_employee_id)
  RETURNING id INTO inactivity_session_id;

  UPDATE public.sesion
  SET revocada_en = now(),
      motivo_revocacion = 'inactivity_timeout'
  WHERE id = inactivity_session_id;

  INSERT INTO public.sesion (empleado_id)
  VALUES (test_employee_id)
  RETURNING id INTO absolute_session_id;

  UPDATE public.sesion
  SET revocada_en = now(),
      motivo_revocacion = 'absolute_timeout'
  WHERE id = absolute_session_id;
END
$$;

DO $$
DECLARE
  created_at timestamp with time zone;
  absolute_expiry timestamp with time zone;
  invalid_reason_session_id uuid;
BEGIN
  SELECT creada_en, expira_absoluta_en
  INTO created_at, absolute_expiry
  FROM public.sesion
  WHERE id = (
    SELECT sesion_id FROM public.sesion_refresh_token
    WHERE token_hash = decode(repeat('11', 32), 'hex')
  );
  IF absolute_expiry <> created_at + interval '7 days' THEN
    RAISE EXCEPTION 'session absolute expiry default is not seven days';
  END IF;

  BEGIN
    INSERT INTO public.sesion_refresh_token (token_hash, sesion_id)
    SELECT decode(repeat('33', 32), 'hex'), sesion_id
    FROM public.sesion_refresh_token
    WHERE token_hash = decode(repeat('11', 32), 'hex');
    RAISE EXCEPTION 'session accepted more than one current refresh token';
  EXCEPTION WHEN unique_violation THEN
    NULL;
  END;

  BEGIN
    WITH nueva_sesion AS (
      INSERT INTO public.sesion (empleado_id)
      SELECT empleado_id
      FROM public.usuario
      ORDER BY empleado_id
      LIMIT 1
      RETURNING id
    )
    INSERT INTO public.sesion_refresh_token (token_hash, sesion_id)
    SELECT decode(repeat('44', 31), 'hex'), id
    FROM nueva_sesion;
    RAISE EXCEPTION 'session accepted a non-SHA-256 token hash';
  EXCEPTION WHEN check_violation THEN
    NULL;
  END;

  BEGIN
    UPDATE public.sesion_refresh_token
    SET rotado_en = NULL
    WHERE token_hash = decode(repeat('11', 32), 'hex');
    RAISE EXCEPTION 'rotated refresh token was made current again';
  EXCEPTION WHEN SQLSTATE '55000' THEN
    NULL;
  END;

  BEGIN
    UPDATE public.sesion
    SET ultima_actividad_en = now()
    WHERE id = (
      SELECT sesion_id FROM public.sesion_refresh_token
      WHERE token_hash = decode(repeat('11', 32), 'hex')
    );
    RAISE EXCEPTION 'revoked session was modified';
  EXCEPTION WHEN SQLSTATE '55000' THEN
    NULL;
  END;

  INSERT INTO public.sesion (empleado_id)
  SELECT empleado_id
  FROM public.usuario
  ORDER BY empleado_id
  LIMIT 1
  RETURNING id INTO invalid_reason_session_id;

  BEGIN
    UPDATE public.sesion
    SET revocada_en = now(),
        motivo_revocacion = 'invalid_reason'
    WHERE id = invalid_reason_session_id;
    RAISE EXCEPTION 'session accepted an unsupported revocation reason';
  EXCEPTION WHEN invalid_text_representation THEN
    NULL;
  END;

  BEGIN
    UPDATE public.sesion
    SET revocada_en = now(),
        motivo_revocacion = NULL
    WHERE id = invalid_reason_session_id;
    RAISE EXCEPTION 'session accepted a revocation timestamp without a reason';
  EXCEPTION WHEN check_violation THEN
    NULL;
  END;
END
$$;

DELETE FROM public.sesion
WHERE id = (
  SELECT sesion_id FROM public.sesion_refresh_token
  WHERE token_hash = decode(repeat('11', 32), 'hex')
);

RESET ROLE;

SELECT extensions.ok(
  (SELECT count(*) = 1
   FROM public.sesion
   WHERE motivo_revocacion = 'inactivity_timeout')
  AND (SELECT count(*) = 1
       FROM public.sesion
       WHERE motivo_revocacion = 'absolute_timeout'),
  'zentra_app can persist both session timeout revocation reasons'
);

SELECT extensions.ok(
  NOT EXISTS (
    SELECT 1 FROM public.sesion_refresh_token
    WHERE token_hash IN (
      decode(repeat('11', 32), 'hex'),
      decode(repeat('22', 32), 'hex')
    )
  ),
  'purging a session cascades removal of its retained refresh-token hashes'
);

SELECT * FROM extensions.finish();
ROLLBACK;
