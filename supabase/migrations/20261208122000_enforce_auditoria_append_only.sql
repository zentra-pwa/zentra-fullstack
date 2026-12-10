CREATE OR REPLACE FUNCTION public.reject_auditoria_mutation()
RETURNS trigger
LANGUAGE plpgsql
AS $function$
BEGIN
  RAISE EXCEPTION 'public.auditoria is append-only; % is not permitted', TG_OP
    USING ERRCODE = '55000';
END;
$function$;

REVOKE ALL PRIVILEGES ON FUNCTION public.reject_auditoria_mutation()
  FROM PUBLIC, anon, authenticated, zentra_app;

CREATE TRIGGER trg_auditoria_append_only
  BEFORE UPDATE OR DELETE ON public.auditoria
  FOR EACH ROW
  EXECUTE FUNCTION public.reject_auditoria_mutation();

REVOKE UPDATE, DELETE, TRUNCATE ON TABLE public.auditoria FROM zentra_app;
