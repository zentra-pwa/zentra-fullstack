-- Portal en el que se abrió la sesión. El backoffice exige una sesión abierta desde su propio login.
CREATE TYPE public.portal_sesion AS ENUM ('empleado', 'backoffice');

ALTER TABLE public.sesion
  ADD COLUMN portal public.portal_sesion NOT NULL DEFAULT 'empleado';

-- Solo al insertar: no se concede UPDATE, así que el portal de una sesión no cambia.
GRANT INSERT (portal) ON TABLE public.sesion TO zentra_app;
