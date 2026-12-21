-- Intentos fallidos sobre un código de restablecimiento. Las filas de activación se quedan en 0.
ALTER TABLE public.token_cuenta
  ADD COLUMN intentos_fallidos integer NOT NULL DEFAULT 0;
