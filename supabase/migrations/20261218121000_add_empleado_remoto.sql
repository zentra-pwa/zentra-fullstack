-- Empleado remoto: no se le asigna ubicación de trabajo (ni geocerca).
ALTER TABLE public.empleado
  ADD COLUMN remoto boolean NOT NULL DEFAULT false;

ALTER TABLE public.empleado
  ADD CONSTRAINT ck_empleado_remoto_sin_ubicacion
  CHECK (NOT remoto OR ubicacion_id IS NULL);
