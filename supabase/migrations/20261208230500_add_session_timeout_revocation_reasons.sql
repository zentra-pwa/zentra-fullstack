ALTER TABLE public.sesion
  DROP CONSTRAINT ck_sesion_motivo_revocacion;

ALTER TABLE public.sesion
  ADD CONSTRAINT ck_sesion_motivo_revocacion CHECK (
    (revocada_en IS NULL) = (motivo_revocacion IS NULL)
    AND (
      motivo_revocacion IS NULL
      OR motivo_revocacion IN (
        'logout',
        'refresh_reuse',
        'password_change',
        'employee_deactivated',
        'role_changed',
        'admin',
        'inactivity_timeout',
        'absolute_timeout'
      )
    )
  );
