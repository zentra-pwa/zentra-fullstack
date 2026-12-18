CREATE EXTENSION IF NOT EXISTS pgtap WITH SCHEMA extensions;

BEGIN;

SELECT extensions.no_plan();

SELECT extensions.ok(
  EXISTS (
    SELECT 1
    FROM pg_catalog.pg_attribute
    WHERE attrelid = 'public.empleado'::regclass
      AND attname = 'remoto'
      AND atttypid = 'boolean'::regtype
      AND attnotnull
      AND atthasdef
      AND NOT attisdropped
  ),
  'empleado.remoto es boolean NOT NULL con valor por defecto'
);

SELECT extensions.is(
  (SELECT pg_catalog.pg_get_expr(adbin, adrelid)
   FROM pg_catalog.pg_attrdef
   WHERE adrelid = 'public.empleado'::regclass
     AND adnum = (SELECT attnum FROM pg_catalog.pg_attribute
                  WHERE attrelid = 'public.empleado'::regclass AND attname = 'remoto')),
  'false',
  'empleado.remoto es false por defecto'
);

SELECT extensions.throws_ok(
  $$UPDATE public.empleado SET remoto = true
    WHERE id = (SELECT min(id) FROM public.empleado WHERE ubicacion_id IS NOT NULL)$$,
  '23514',
  NULL,
  'un empleado remoto no puede tener ubicación'
);

SELECT extensions.lives_ok(
  $$UPDATE public.empleado SET remoto = true, ubicacion_id = NULL
    WHERE id = (SELECT min(id) FROM public.empleado)$$,
  'un empleado remoto sin ubicación es válido'
);

SELECT extensions.ok(
  EXISTS (SELECT 1 FROM public.escala_vacaciones WHERE meses_servicio_desde = 12 AND dias_vacaciones = 14)
  AND EXISTS (SELECT 1 FROM public.escala_vacaciones WHERE meses_servicio_desde = 60 AND dias_vacaciones = 18),
  'escala_vacaciones contiene 12 meses -> 14 días y 60 meses -> 18 días'
);

SELECT * FROM extensions.finish();

ROLLBACK;
