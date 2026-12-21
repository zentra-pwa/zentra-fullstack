-- El correo se guarda en minúsculas y sin espacios en los extremos.
-- Si dos filas chocaran tras normalizar, el UNIQUE existente hace fallar y revertir la migración.
UPDATE public.empleado
SET correo = lower(btrim(correo))
WHERE correo <> lower(btrim(correo));

ALTER TABLE public.empleado
  ADD CONSTRAINT ck_empleado_correo_normalizado
  CHECK (correo = lower(btrim(correo)));
