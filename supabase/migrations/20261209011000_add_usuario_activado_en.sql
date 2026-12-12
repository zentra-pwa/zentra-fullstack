ALTER TABLE public.usuario
  ADD COLUMN activado_en timestamp with time zone;

UPDATE public.usuario
SET activado_en = now()
WHERE activado_en IS NULL;
