CREATE TYPE public.motivo_revocacion_sesion AS ENUM (
  'logout',
  'refresh_reuse',
  'password_change',
  'employee_deactivated',
  'role_changed',
  'admin',
  'inactivity_timeout',
  'absolute_timeout'
);

ALTER TABLE public.sesion
  DROP CONSTRAINT ck_sesion_motivo_revocacion;

ALTER TABLE public.sesion
  ALTER COLUMN motivo_revocacion
  TYPE public.motivo_revocacion_sesion
  USING motivo_revocacion::public.motivo_revocacion_sesion;

ALTER TABLE public.sesion
  ADD CONSTRAINT ck_sesion_motivo_revocacion CHECK (
    (revocada_en IS NULL) = (motivo_revocacion IS NULL)
  );
