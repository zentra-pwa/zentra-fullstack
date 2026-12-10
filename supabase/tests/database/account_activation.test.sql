CREATE EXTENSION IF NOT EXISTS pgtap WITH SCHEMA extensions;

BEGIN;

SELECT extensions.no_plan();

SELECT extensions.ok(
  EXISTS (
    SELECT 1
    FROM pg_catalog.pg_attribute
    WHERE attrelid = 'public.usuario'::regclass
      AND attname = 'activado_en'
      AND atttypid = 'timestamp with time zone'::regtype
      AND NOT attnotnull
      AND NOT atthasdef
      AND NOT attisdropped
  ),
  'usuario.activado_en is a nullable timestamp without a default'
);

SELECT extensions.ok(
  EXISTS (SELECT 1 FROM public.usuario)
  AND NOT EXISTS (
    SELECT 1 FROM public.usuario WHERE activado_en IS NULL
  ),
  'existing and seeded accounts are active'
);

UPDATE public.usuario
SET activado_en = NULL
WHERE empleado_id = (
  SELECT min(empleado_id) FROM public.usuario
);

SELECT extensions.ok(
  (
    SELECT activado_en IS NULL
    FROM public.usuario
    ORDER BY empleado_id
    LIMIT 1
  ),
  'new accounts can remain pending activation'
);

SELECT extensions.ok(
  EXISTS (
    SELECT 1
    FROM pg_catalog.pg_constraint
    WHERE conrelid = 'public.token_cuenta'::regclass
      AND confrelid = 'public.empleado'::regclass
      AND contype = 'f'
  )
  AND NOT EXISTS (
    SELECT 1
    FROM pg_catalog.pg_constraint
    WHERE conrelid = 'public.token_cuenta'::regclass
      AND confrelid = 'public.usuario'::regclass
      AND contype = 'f'
  ),
  'account activation tokens can exist before a usuario row'
);

SELECT extensions.is(
  (SELECT vigencia_token_activacion_horas FROM public.organizacion WHERE id = 1),
  72,
  'activation tokens use the configured 72-hour default'
);

SELECT extensions.is(
  (SELECT vigencia_token_restablecimiento_minutos FROM public.organizacion WHERE id = 1),
  20,
  'password reset tokens use the configured 20-minute default'
);

SELECT * FROM extensions.finish();

ROLLBACK;
