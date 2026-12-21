-- Escala referencial (se valida con RR.HH. contra el art. 177 del Código de Trabajo):
-- 14 días desde los 12 meses de servicio y 18 días desde los 60 meses.
INSERT INTO public.escala_vacaciones (meses_servicio_desde, dias_vacaciones)
VALUES (12, 14), (60, 18)
ON CONFLICT (meses_servicio_desde) DO NOTHING;
