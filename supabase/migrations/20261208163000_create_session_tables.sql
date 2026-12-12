CREATE TABLE public.sesion (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  empleado_id integer NOT NULL
    REFERENCES public.usuario (empleado_id),
  creada_en timestamp with time zone NOT NULL DEFAULT now(),
  ultima_actividad_en timestamp with time zone NOT NULL DEFAULT now(),
  expira_absoluta_en timestamp with time zone NOT NULL
    DEFAULT (now() + interval '7 days'),
  revocada_en timestamp with time zone,
  motivo_revocacion text,
  CONSTRAINT ck_sesion_actividad CHECK (ultima_actividad_en >= creada_en),
  CONSTRAINT ck_sesion_expiracion CHECK (
    expira_absoluta_en > creada_en
    AND ultima_actividad_en <= expira_absoluta_en
  ),
  CONSTRAINT ck_sesion_motivo_revocacion CHECK (
    (revocada_en IS NULL) = (motivo_revocacion IS NULL)
    AND (
      motivo_revocacion IS NULL
      OR motivo_revocacion IN (
        'logout',
        'refresh_reuse',
        'password_change',
        'employee_deactivated',
        'role_changed',
        'admin'
      )
    )
  )
);

CREATE INDEX ix_sesion_empleado
  ON public.sesion (empleado_id);

CREATE INDEX ix_sesion_expiracion_absoluta
  ON public.sesion (expira_absoluta_en);

CREATE INDEX ix_sesion_actividad
  ON public.sesion (ultima_actividad_en)
  WHERE revocada_en IS NULL;

CREATE TABLE public.sesion_refresh_token (
  token_hash bytea PRIMARY KEY,
  sesion_id uuid NOT NULL
    REFERENCES public.sesion (id) ON DELETE CASCADE,
  emitido_en timestamp with time zone NOT NULL DEFAULT now(),
  rotado_en timestamp with time zone,
  CONSTRAINT ck_sesion_refresh_hash_sha256 CHECK (octet_length(token_hash) = 32),
  CONSTRAINT ck_sesion_refresh_rotacion CHECK (
    rotado_en IS NULL OR rotado_en >= emitido_en
  )
);

CREATE INDEX ix_sesion_refresh_token_sesion
  ON public.sesion_refresh_token (sesion_id);

CREATE UNIQUE INDEX uq_sesion_refresh_token_actual
  ON public.sesion_refresh_token (sesion_id)
  WHERE rotado_en IS NULL;

CREATE FUNCTION public.guard_sesion_revocation()
RETURNS trigger
LANGUAGE plpgsql
AS $function$
BEGIN
  IF OLD.revocada_en IS NOT NULL THEN
    RAISE EXCEPTION 'a revoked session cannot be changed'
      USING ERRCODE = '55000';
  END IF;

  RETURN NEW;
END;
$function$;

REVOKE ALL PRIVILEGES ON FUNCTION public.guard_sesion_revocation()
  FROM PUBLIC, anon, authenticated, zentra_app;

CREATE TRIGGER trg_sesion_revocation
  BEFORE UPDATE ON public.sesion
  FOR EACH ROW
  EXECUTE FUNCTION public.guard_sesion_revocation();

CREATE FUNCTION public.guard_sesion_refresh_token_rotation()
RETURNS trigger
LANGUAGE plpgsql
AS $function$
BEGIN
  IF OLD.rotado_en IS NOT NULL OR NEW.rotado_en IS NULL THEN
    RAISE EXCEPTION 'refresh-token history is immutable after rotation'
      USING ERRCODE = '55000';
  END IF;

  RETURN NEW;
END;
$function$;

REVOKE ALL PRIVILEGES ON FUNCTION public.guard_sesion_refresh_token_rotation()
  FROM PUBLIC, anon, authenticated, zentra_app;

CREATE TRIGGER trg_sesion_refresh_token_rotation
  BEFORE UPDATE ON public.sesion_refresh_token
  FOR EACH ROW
  EXECUTE FUNCTION public.guard_sesion_refresh_token_rotation();

ALTER TABLE public.sesion ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.sesion_refresh_token ENABLE ROW LEVEL SECURITY;

REVOKE ALL PRIVILEGES ON TABLE
  public.sesion,
  public.sesion_refresh_token
FROM anon, authenticated;

GRANT SELECT, DELETE ON TABLE public.sesion TO zentra_app;
GRANT INSERT (empleado_id) ON TABLE public.sesion TO zentra_app;
GRANT UPDATE (ultima_actividad_en, revocada_en, motivo_revocacion)
  ON TABLE public.sesion TO zentra_app;

GRANT SELECT ON TABLE public.sesion_refresh_token TO zentra_app;
GRANT INSERT (token_hash, sesion_id)
  ON TABLE public.sesion_refresh_token TO zentra_app;
GRANT UPDATE (rotado_en) ON TABLE public.sesion_refresh_token TO zentra_app;
