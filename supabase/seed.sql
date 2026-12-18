-- Synthetic local fixtures only. Do not deploy this seed to production.
-- password_hash values are non-authenticating placeholders; document paths are metadata only.

BEGIN;

INSERT INTO public.organizacion (
  id,
  nombre,
  zona_horaria,
  max_horas_jornada,
  tolerancia_discrepancia_min,
  antiguedad_max_marcaje_offline_horas,
  plazo_reporte_horas_extra_dias,
  plazo_respuesta_supervisor_dias_habiles,
  recargo_diurna_pct,
  recargo_nocturna_pct,
  recargo_feriado_pct,
  intentos_max_login,
  bloqueo_min,
  vigencia_token_activacion_horas,
  vigencia_token_restablecimiento_minutos,
  dias_retencion_fotos,
  tamano_max_foto_kb,
  geolocalizacion_obligatoria,
  bloquear_fuera_de_geocerca,
  precision_max_geolocalizacion_m
)
VALUES (
  1,
  'Zentra Demo',
  'America/Santo_Domingo',
  12,
  5,
  24,
  3,
  2,
  35,
  15,
  100,
  5,
  15,
  72,
  20,
  30,
  5120,
  true,
  true,
  50
);

INSERT INTO public.escala_vacaciones (meses_servicio_desde, dias_vacaciones)
VALUES
  (12, 14),
  (60, 18)
ON CONFLICT (meses_servicio_desde) DO NOTHING;

INSERT INTO public.feriado (fecha, nombre)
VALUES ('2026-12-25', 'Navidad (demo)');

INSERT INTO public.jornada (
  id,
  nombre,
  hora_entrada,
  hora_salida,
  tiempo_gracia_min,
  activa
)
OVERRIDING SYSTEM VALUE
VALUES (1, 'Jornada diurna demo', '08:00', '17:00', 10, true);

INSERT INTO public.jornada_dia (jornada_id, dia_semana)
VALUES
  (1, 1),
  (1, 2),
  (1, 3),
  (1, 4),
  (1, 5);

INSERT INTO public.ubicacion_trabajo (
  id,
  nombre,
  direccion,
  latitud,
  longitud,
  radio_m,
  activa,
  creada_en
)
OVERRIDING SYSTEM VALUE
VALUES (
  1,
  'Sede demo',
  'Calle de ejemplo 123, Santo Domingo',
  18.486100,
  -69.931200,
  150,
  true,
  '2026-12-01 12:00:00-04'
);

-- Insert the department without its supervisor to break the department/employee FK cycle.
INSERT INTO public.departamento (id, supervisor_id, nombre_dept)
OVERRIDING SYSTEM VALUE
VALUES (1, NULL, 'Operaciones demo');

INSERT INTO public.cargo (
  id,
  nombre_cargo,
  departamento_id,
  salariomin,
  salariomax
)
OVERRIDING SYSTEM VALUE
VALUES
  (1, 'Analista demo', 1, 25000.00, 40000.00),
  (2, 'Supervisor demo', 1, 40000.00, 60000.00),
  (3, 'Recursos humanos demo', 1, 45000.00, 65000.00);

INSERT INTO public.tipo_permiso (
  id,
  nombre,
  exige_documento,
  descuenta_vacaciones
)
OVERRIDING SYSTEM VALUE
VALUES
  (1, 'Cita médica demo', true, false),
  (2, 'Asunto personal demo', false, false);

INSERT INTO public.empleado (
  id,
  nombres,
  apellidos,
  correo,
  documento_identidad,
  ubicacion_id,
  telefono,
  direccion,
  fecha_nacimiento,
  cargo_id,
  fecha_ingreso,
  jornada_id,
  estado,
  fecha_baja,
  motivo_baja
)
OVERRIDING SYSTEM VALUE
VALUES
  (
    1,
    'Ana',
    'Ejemplo',
    'ana.demo@example.test',
    '00000000001',
    1,
    '+1-555-0101',
    'Dirección demo 1',
    '1990-04-15',
    1,
    '2023-01-09',
    1,
    'activo',
    NULL,
    NULL
  ),
  (
    2,
    'Laura',
    'Supervisora',
    'laura.supervisora@example.test',
    '00000000002',
    1,
    '+1-555-0102',
    'Dirección demo 2',
    '1985-08-20',
    2,
    '2022-03-01',
    1,
    'activo',
    NULL,
    NULL
  ),
  (
    3,
    'Rafael',
    'Recursos',
    'rafael.rrhh@example.test',
    '00000000003',
    1,
    '+1-555-0103',
    'Dirección demo 3',
    '1988-11-02',
    3,
    '2021-06-15',
    1,
    'activo',
    NULL,
    NULL
  );

UPDATE public.departamento
SET supervisor_id = 2
WHERE id = 1;

INSERT INTO public.usuario (
  empleado_id,
  rol,
  password_hash,
  intentos_fallidos,
  bloqueado_hasta,
  ultimo_acceso,
  aviso_privacidad_aceptado_en,
  activado_en
)
VALUES
  (1, 'empleado', 'seed-only-not-a-valid-password-hash', 0, NULL, NULL, '2026-12-01 12:00:00-04', now()),
  (2, 'supervisor', 'seed-only-not-a-valid-password-hash', 0, NULL, NULL, '2026-12-01 12:00:00-04', now()),
  (3, 'rrhh', 'seed-only-not-a-valid-password-hash', 0, NULL, NULL, '2026-12-01 12:00:00-04', now());

INSERT INTO public.saldo_vacaciones (
  id,
  empleado_id,
  periodo_inicio,
  dias_correspondientes,
  dias_reservados,
  dias_disfrutados
)
OVERRIDING SYSTEM VALUE
VALUES (1, 1, '2026-01-01', 14, 2, 3);

INSERT INTO public.marcaje (
  id,
  id_cliente,
  empleado_id,
  tipo,
  hora_dispositivo,
  hora_servidor,
  discrepancia_hora,
  origen,
  estado_sync,
  fecha_jornada,
  foto_referencia_ruta,
  foto_referencia_actualizada_en,
  estado_geolocalizacion,
  ubicacion_id
)
OVERRIDING SYSTEM VALUE
VALUES
  (
    1,
    '00000000-0000-4000-8000-000000000001',
    1,
    'entrada',
    '2026-12-02 08:00:00-04',
    '2026-12-02 08:00:00-04',
    false,
    'en_linea',
    'sincronizado',
    '2026-12-02',
    NULL,
    NULL,
    'dentro_geocerca',
    1
  ),
  (
    2,
    '00000000-0000-4000-8000-000000000002',
    1,
    'salida',
    '2026-12-02 17:00:00-04',
    '2026-12-02 17:00:00-04',
    false,
    'en_linea',
    'sincronizado',
    '2026-12-02',
    NULL,
    NULL,
    'dentro_geocerca',
    1
  ),
  (
    3,
    '00000000-0000-4000-8000-000000000003',
    1,
    'entrada',
    '2026-12-03 08:17:00-04',
    '2026-12-03 08:17:00-04',
    false,
    'en_linea',
    'sincronizado',
    '2026-12-03',
    NULL,
    NULL,
    'dentro_geocerca',
    1
  ),
  (
    4,
    '00000000-0000-4000-8000-000000000004',
    1,
    'salida',
    '2026-12-03 17:00:00-04',
    '2026-12-03 17:00:00-04',
    false,
    'en_linea',
    'sincronizado',
    '2026-12-03',
    NULL,
    NULL,
    'dentro_geocerca',
    1
  ),
  (
    5,
    '00000000-0000-4000-8000-000000000005',
    1,
    'entrada',
    '2026-12-04 08:05:00-04',
    '2026-12-04 08:12:00-04',
    true,
    'offline',
    'pendiente',
    '2026-12-04',
    NULL,
    NULL,
    'precision_insuficiente',
    1
  );

INSERT INTO public.solicitud (
  id,
  empleado_id,
  supervisor_asignado_id,
  tipo,
  tipo_permiso_id,
  fecha_inicio,
  fecha_fin,
  duracion,
  hora_inicio,
  hora_fin,
  cantidad_dias,
  motivo,
  creada_en,
  estado,
  cancelada_por,
  cancelada_en,
  motivo_cancelacion
)
OVERRIDING SYSTEM VALUE
VALUES
  (
    1,
    1,
    2,
    'vacaciones',
    NULL,
    '2026-12-07',
    '2026-12-08',
    'dia_completo',
    NULL,
    NULL,
    2,
    'Descanso anual de demostración',
    '2026-11-20 09:00:00-04',
    'aprobada',
    NULL,
    NULL,
    NULL
  ),
  (
    2,
    1,
    2,
    'permiso',
    2,
    '2026-12-09',
    '2026-12-09',
    'por_horas',
    '10:00',
    '11:00',
    0,
    'Asunto personal de demostración',
    '2026-12-01 10:00:00-04',
    'aprobada',
    NULL,
    NULL,
    NULL
  ),
  (
    3,
    1,
    2,
    'permiso',
    1,
    '2026-12-10',
    '2026-12-10',
    'dia_completo',
    NULL,
    NULL,
    1,
    'Cita médica de demostración',
    '2026-12-02 10:00:00-04',
    'pendiente_supervisor',
    NULL,
    NULL,
    NULL
  ),
  (
    4,
    1,
    2,
    'vacaciones',
    NULL,
    '2026-12-14',
    '2026-12-14',
    'dia_completo',
    NULL,
    NULL,
    1,
    'Solicitud cancelada de demostración',
    '2026-11-25 09:00:00-04',
    'cancelada',
    1,
    '2026-11-26 09:00:00-04',
    'Cambio de planes'
  );

INSERT INTO public.hora_extra (
  id,
  empleado_id,
  supervisor_asignado_id,
  fecha,
  hora_inicio,
  hora_fin,
  motivo,
  clasificacion,
  advertencia_sin_marcaje,
  creada_en,
  estado,
  cancelada_por,
  cancelada_en,
  motivo_cancelacion
)
OVERRIDING SYSTEM VALUE
VALUES
  (
    1,
    1,
    2,
    '2026-12-02',
    '17:30',
    '19:30',
    'Cierre mensual de demostración',
    'diurna',
    false,
    '2026-12-02 17:15:00-04',
    'aprobada',
    NULL,
    NULL,
    NULL
  ),
  (
    2,
    1,
    2,
    '2026-12-03',
    '22:00',
    '01:00',
    'Mantenimiento nocturno de demostración',
    'nocturna',
    false,
    '2026-12-03 16:00:00-04',
    'pendiente_supervisor',
    NULL,
    NULL,
    NULL
  );

INSERT INTO public.decision_solicitud (
  solicitud_id,
  nivel,
  decision,
  decisor_id,
  decidido_en,
  motivo_rechazo
)
VALUES
  (1, 'supervisor', 'aprobada', 2, '2026-11-21 09:00:00-04', NULL),
  (1, 'rrhh', 'aprobada', 3, '2026-11-21 10:00:00-04', NULL),
  (2, 'supervisor', 'aprobada', 2, '2026-12-02 11:00:00-04', NULL);

INSERT INTO public.decision_hora_extra (
  hora_extra_id,
  nivel,
  decision,
  decisor_id,
  decidido_en,
  motivo
)
VALUES
  (1, 'supervisor', 'aprobada', 2, '2026-12-02 20:00:00-04', NULL),
  (1, 'rrhh', 'aprobada', 3, '2026-12-03 09:00:00-04', NULL);

INSERT INTO public.asistencia_dia (
  id,
  empleado_id,
  jornada_id,
  fecha,
  entrada_marcaje_id,
  salida_marcaje_id,
  horas_trabajadas,
  minutos_tardanza,
  estado,
  solicitud_justificante_id
)
OVERRIDING SYSTEM VALUE
VALUES
  (1, 1, 1, '2026-12-02', 1, 2, 8.00, 0, 'puntual', NULL),
  (2, 1, 1, '2026-12-03', 3, 4, 7.72, 17, 'tardanza', NULL),
  (3, 1, 1, '2026-12-04', 5, NULL, 0.00, 0, 'incompleta', NULL);

INSERT INTO public.incidencia (
  id,
  empleado_id,
  fecha,
  tipo,
  marcaje_id,
  creada_en,
  estado,
  revisada_por,
  revisada_en,
  nota_revision
)
OVERRIDING SYSTEM VALUE
VALUES
  (
    1,
    1,
    '2026-12-03',
    'tardanza',
    3,
    '2026-12-03 08:20:00-04',
    'revisada',
    2,
    '2026-12-03 10:00:00-04',
    'Incidencia revisada en datos de demostración'
  ),
  (
    2,
    1,
    '2026-12-04',
    'marcaje_incompleto',
    5,
    '2026-12-04 08:15:00-04',
    'pendiente',
    NULL,
    NULL,
    NULL
  );

INSERT INTO public.documento_respaldo (
  id,
  solicitud_id,
  hora_extra_id,
  nombre_original,
  tipo_mime,
  tamano_bytes,
  ruta_almacenamiento,
  subido_por,
  subido_en
)
OVERRIDING SYSTEM VALUE
VALUES (
  1,
  3,
  NULL,
  'justificante-demo.pdf',
  'application/pdf',
  1024,
  'seed-demo/solicitudes/justificante-demo.pdf',
  1,
  '2026-12-02 10:05:00-04'
);

INSERT INTO public.notificacion (
  id,
  destinatario_id,
  tipo,
  titulo,
  mensaje,
  creada_en,
  solicitud_id,
  hora_extra_id,
  incidencia_id,
  leida_en,
  correo_enviado_en,
  correo_error
)
OVERRIDING SYSTEM VALUE
VALUES
  (
    1,
    1,
    'solicitud_aprobada',
    'Solicitud aprobada (demo)',
    'Tu solicitud de vacaciones de demostración fue aprobada.',
    '2026-11-21 10:01:00-04',
    1,
    NULL,
    NULL,
    '2026-11-21 10:05:00-04',
    NULL,
    NULL
  ),
  (
    2,
    1,
    'hora_extra_pendiente_revision',
    'Hora extra pendiente (demo)',
    'Tu solicitud de hora extra está pendiente de revisión.',
    '2026-12-03 16:01:00-04',
    NULL,
    2,
    NULL,
    NULL,
    NULL,
    NULL
  ),
  (
    3,
    1,
    'incidencia_pendiente_revision',
    'Incidencia pendiente (demo)',
    'Hay un marcaje incompleto pendiente de revisión.',
    '2026-12-04 08:16:00-04',
    NULL,
    NULL,
    2,
    NULL,
    NULL,
    NULL
  );

INSERT INTO public.ajuste_saldo (
  id,
  saldo_id,
  dias,
  motivo,
  ajustado_por,
  ajustado_en
)
OVERRIDING SYSTEM VALUE
VALUES (
  1,
  1,
  1,
  'Ajuste inicial de demostración',
  3,
  '2026-12-01 12:00:00-04'
);

INSERT INTO public.auditoria (
  id,
  ocurrido_en,
  actor_id,
  accion,
  entidad,
  entidad_id,
  valores_anteriores,
  valores_nuevos,
  origen
)
OVERRIDING SYSTEM VALUE
VALUES (
  1,
  '2026-12-01 12:00:00-04',
  3,
  'seed_demo',
  'organizacion',
  '1',
  NULL,
  '{"nombre":"Zentra Demo"}'::jsonb,
  'seed local'
);

INSERT INTO public.token_cuenta (
  id,
  empleado_id,
  proposito,
  token_hash,
  creado_en,
  vence_en,
  usado_en
)
OVERRIDING SYSTEM VALUE
VALUES (
  1,
  1,
  'activacion',
  'seed-demo-token-hash-00000000000000000000000000000000',
  '2026-12-01 12:00:00-04',
  '2026-12-02 12:00:00-04',
  NULL
);

SELECT setval(pg_get_serial_sequence('public.ajuste_saldo', 'id'), (SELECT MAX(id) FROM public.ajuste_saldo), true);
SELECT setval(pg_get_serial_sequence('public.asistencia_dia', 'id'), (SELECT MAX(id) FROM public.asistencia_dia), true);
SELECT setval(pg_get_serial_sequence('public.auditoria', 'id'), (SELECT MAX(id) FROM public.auditoria), true);
SELECT setval(pg_get_serial_sequence('public.cargo', 'id'), (SELECT MAX(id) FROM public.cargo), true);
SELECT setval(pg_get_serial_sequence('public.departamento', 'id'), (SELECT MAX(id) FROM public.departamento), true);
SELECT setval(pg_get_serial_sequence('public.documento_respaldo', 'id'), (SELECT MAX(id) FROM public.documento_respaldo), true);
SELECT setval(pg_get_serial_sequence('public.empleado', 'id'), (SELECT MAX(id) FROM public.empleado), true);
SELECT setval(pg_get_serial_sequence('public.hora_extra', 'id'), (SELECT MAX(id) FROM public.hora_extra), true);
SELECT setval(pg_get_serial_sequence('public.incidencia', 'id'), (SELECT MAX(id) FROM public.incidencia), true);
SELECT setval(pg_get_serial_sequence('public.jornada', 'id'), (SELECT MAX(id) FROM public.jornada), true);
SELECT setval(pg_get_serial_sequence('public.marcaje', 'id'), (SELECT MAX(id) FROM public.marcaje), true);
SELECT setval(pg_get_serial_sequence('public.notificacion', 'id'), (SELECT MAX(id) FROM public.notificacion), true);
SELECT setval(pg_get_serial_sequence('public.saldo_vacaciones', 'id'), (SELECT MAX(id) FROM public.saldo_vacaciones), true);
SELECT setval(pg_get_serial_sequence('public.solicitud', 'id'), (SELECT MAX(id) FROM public.solicitud), true);
SELECT setval(pg_get_serial_sequence('public.tipo_permiso', 'id'), (SELECT MAX(id) FROM public.tipo_permiso), true);
SELECT setval(pg_get_serial_sequence('public.token_cuenta', 'id'), (SELECT MAX(id) FROM public.token_cuenta), true);
SELECT setval(pg_get_serial_sequence('public.ubicacion_trabajo', 'id'), (SELECT MAX(id) FROM public.ubicacion_trabajo), true);

COMMIT;
