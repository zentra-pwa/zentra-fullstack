CREATE EXTENSION IF NOT EXISTS pgtap WITH SCHEMA extensions;

BEGIN;

SELECT extensions.no_plan();

SELECT extensions.ok(
  EXISTS (
    SELECT 1
    FROM pg_catalog.pg_constraint
    WHERE conrelid = 'public.empleado'::regclass
      AND conname = 'ck_empleado_correo_normalizado'
      AND contype = 'c'
  ),
  'empleado.correo tiene el CHECK de normalización'
);

SELECT extensions.ok(
  NOT EXISTS (SELECT 1 FROM public.empleado WHERE correo <> lower(btrim(correo))),
  'ningún correo existente queda sin normalizar'
);

SELECT extensions.throws_ok(
  $$UPDATE public.empleado SET correo = 'Mayuscula@Example.com'
    WHERE id = (SELECT min(id) FROM public.empleado)$$,
  '23514',
  NULL,
  'el CHECK rechaza mayúsculas'
);

SELECT extensions.throws_ok(
  $$UPDATE public.empleado SET correo = ' espacio@example.com '
    WHERE id = (SELECT min(id) FROM public.empleado)$$,
  '23514',
  NULL,
  'el CHECK rechaza espacios en los extremos'
);

SELECT * FROM extensions.finish();

ROLLBACK;
