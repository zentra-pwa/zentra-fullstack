SET local check_function_bodies = off;

CREATE TABLE "public"."ajuste_saldo" (
  "id"           integer                  GENERATED ALWAYS AS IDENTITY NOT NULL,
  "saldo_id"     integer                  NOT NULL,
  "dias"         integer                  NOT NULL,
  "motivo"       text                     NOT NULL,
  "ajustado_por" integer                  NOT NULL,
  "ajustado_en"  timestamp with time zone NOT NULL DEFAULT now(),
  CONSTRAINT "ajuste_saldo_pkey" PRIMARY KEY (id)
);

ALTER TABLE "public"."ajuste_saldo"
  ENABLE ROW LEVEL SECURITY;

CREATE TABLE "public"."asistencia_dia" (
  "id"                 integer      GENERATED ALWAYS AS IDENTITY NOT NULL,
  "empleado_id"        integer      NOT NULL,
  "jornada_id"         integer      NOT NULL,
  "fecha"              date         NOT NULL,
  "entrada_marcaje_id" integer,
  "salida_marcaje_id"  integer,
  "horas_trabajadas"   numeric(5,2) NOT NULL DEFAULT 0.00,
  "minutos_tardanza"   integer      NOT NULL DEFAULT 0,
  CONSTRAINT "asistencia_dia_pkey" PRIMARY KEY (id),
  CONSTRAINT "ck_asistencia_valores" CHECK (((horas_trabajadas >= (0)::numeric) AND (minutos_tardanza >= 0))),
  CONSTRAINT "uq_asistencia_dia" UNIQUE (empleado_id, fecha)
);

ALTER TABLE "public"."asistencia_dia"
  ENABLE ROW LEVEL SECURITY;

CREATE TABLE "public"."auditoria" (
  "id"                 integer                  GENERATED ALWAYS AS IDENTITY NOT NULL,
  "ocurrido_en"        timestamp with time zone NOT NULL DEFAULT now(),
  "actor_id"           integer,
  "accion"             character varying(100)   NOT NULL,
  "entidad"            character varying(100)   NOT NULL,
  "entidad_id"         character varying(100)   NOT NULL,
  "valores_anteriores" jsonb,
  "valores_nuevos"     jsonb,
  "origen"             character varying(100)   NOT NULL,
  CONSTRAINT "auditoria_pkey" PRIMARY KEY (id)
);

ALTER TABLE "public"."auditoria"
  ENABLE ROW LEVEL SECURITY;

CREATE TABLE "public"."cargo" (
  "id"              integer                GENERATED ALWAYS AS IDENTITY NOT NULL,
  "nombre_cargo"    character varying(100) NOT NULL,
  "departamento_id" integer                NOT NULL,
  "salariomin"      numeric(12,2)          NOT NULL,
  "salariomax"      numeric(12,2)          NOT NULL,
  CONSTRAINT "cargo_pkey" PRIMARY KEY (id),
  CONSTRAINT "ck_cargo_salarios" CHECK (((salariomin >= (0)::numeric) AND (salariomin <= salariomax))),
  CONSTRAINT "uq_cargo" UNIQUE (departamento_id, nombre_cargo)
);

ALTER TABLE "public"."cargo"
  ENABLE ROW LEVEL SECURITY;

CREATE TABLE "public"."decision_hora_extra" (
  "hora_extra_id" integer NOT NULL
);

ALTER TABLE "public"."decision_hora_extra"
  ENABLE ROW LEVEL SECURITY;

CREATE TABLE "public"."decision_solicitud" (
  "solicitud_id" integer NOT NULL
);

ALTER TABLE "public"."decision_solicitud"
  ENABLE ROW LEVEL SECURITY;

CREATE TABLE "public"."departamento" (
  "id"            integer                GENERATED ALWAYS AS IDENTITY NOT NULL,
  "supervisor_id" integer,
  "nombre_dept"   character varying(100) NOT NULL,
  CONSTRAINT "departamento_pkey" PRIMARY KEY (id),
  CONSTRAINT "uq_departamento_nombre" UNIQUE (nombre_dept)
);

ALTER TABLE "public"."departamento"
  ENABLE ROW LEVEL SECURITY;

CREATE TABLE "public"."documento_respaldo" (
  "id"                  integer                  GENERATED ALWAYS AS IDENTITY NOT NULL,
  "solicitud_id"        integer,
  "hora_extra_id"       integer,
  "nombre_original"     character varying(255)   NOT NULL,
  "tipo_mime"           character varying(120)   NOT NULL,
  "tamano_bytes"        integer                  NOT NULL,
  "ruta_almacenamiento" text                     NOT NULL,
  "subido_por"          integer                  NOT NULL,
  "subido_en"           timestamp with time zone NOT NULL DEFAULT now(),
  CONSTRAINT "ck_documento_destino" CHECK ((num_nonnulls(solicitud_id, hora_extra_id) = 1)),
  CONSTRAINT "ck_documento_tamano" CHECK ((tamano_bytes > 0)),
  CONSTRAINT "documento_respaldo_pkey" PRIMARY KEY (id)
);

ALTER TABLE "public"."documento_respaldo"
  ENABLE ROW LEVEL SECURITY;

CREATE TABLE "public"."empleado" (
  "id"                  integer                GENERATED ALWAYS AS IDENTITY NOT NULL,
  "nombres"             character varying(100) NOT NULL,
  "apellidos"           character varying(100) NOT NULL,
  "correo"              character varying(254) NOT NULL,
  "documento_identidad" character varying(11)  NOT NULL,
  "ubicacion_id"        integer,
  "telefono"            character varying(20),
  "direccion"           character varying(255),
  "fecha_nacimiento"    date,
  "cargo_id"            integer                NOT NULL,
  "fecha_ingreso"       date                   NOT NULL,
  "jornada_id"          integer                NOT NULL,
  CONSTRAINT "empleado_correo_key" UNIQUE (correo),
  CONSTRAINT "empleado_documento_identidad_key" UNIQUE (documento_identidad),
  CONSTRAINT "empleado_pkey" PRIMARY KEY (id)
);

ALTER TABLE "public"."empleado"
  ENABLE ROW LEVEL SECURITY;

CREATE TABLE "public"."escala_vacaciones" (
  "meses_servicio_desde" integer NOT NULL,
  "dias_vacaciones"      integer NOT NULL,
  CONSTRAINT "escala_vacaciones_pkey" PRIMARY KEY (meses_servicio_desde)
);

ALTER TABLE "public"."escala_vacaciones"
  ENABLE ROW LEVEL SECURITY;

CREATE TABLE "public"."feriado" (
  "fecha"  date                   NOT NULL,
  "nombre" character varying(120) NOT NULL,
  CONSTRAINT "feriado_pkey" PRIMARY KEY (fecha)
);

ALTER TABLE "public"."feriado"
  ENABLE ROW LEVEL SECURITY;

CREATE TABLE "public"."hora_extra" (
  "id"                     integer                GENERATED ALWAYS AS IDENTITY NOT NULL,
  "empleado_id"            integer                NOT NULL,
  "supervisor_asignado_id" integer,
  "fecha"                  date                   NOT NULL,
  "hora_inicio"            time without time zone NOT NULL,
  "hora_fin"               time without time zone NOT NULL,
  "motivo"                 text                   NOT NULL,
  CONSTRAINT "ck_hora_extra_horas" CHECK ((hora_fin <> hora_inicio)),
  CONSTRAINT "hora_extra_pkey" PRIMARY KEY (id)
);

ALTER TABLE "public"."hora_extra"
  ENABLE ROW LEVEL SECURITY;

CREATE TABLE "public"."incidencia" (
  "id"          integer GENERATED ALWAYS AS IDENTITY NOT NULL,
  "empleado_id" integer NOT NULL,
  "fecha"       date    NOT NULL,
  CONSTRAINT "incidencia_pkey" PRIMARY KEY (id)
);

ALTER TABLE "public"."incidencia"
  ENABLE ROW LEVEL SECURITY;

CREATE TABLE "public"."jornada_dia" (
  "jornada_id" integer  NOT NULL,
  "dia_semana" smallint NOT NULL,
  CONSTRAINT "ck_dia_semana" CHECK (((dia_semana >= 1) AND (dia_semana <= 7))),
  CONSTRAINT "jornada_dia_pkey" PRIMARY KEY (jornada_id, dia_semana)
);

ALTER TABLE "public"."jornada_dia"
  ENABLE ROW LEVEL SECURITY;

CREATE TABLE "public"."jornada" (
  "id"                integer                GENERATED ALWAYS AS IDENTITY NOT NULL,
  "nombre"            character varying(100) NOT NULL,
  "hora_entrada"      time without time zone NOT NULL,
  "hora_salida"       time without time zone NOT NULL,
  "tiempo_gracia_min" integer                NOT NULL,
  "activa"            boolean                NOT NULL DEFAULT true,
  CONSTRAINT "ck_jornada_gracia" CHECK ((tiempo_gracia_min >= 0)),
  CONSTRAINT "jornada_nombre_key" UNIQUE (nombre),
  CONSTRAINT "jornada_pkey" PRIMARY KEY (id)
);

ALTER TABLE "public"."jornada"
  ENABLE ROW LEVEL SECURITY;

CREATE TABLE "public"."marcaje" (
  "id"          integer GENERATED ALWAYS AS IDENTITY NOT NULL,
  "id_cliente"  uuid    NOT NULL,
  "empleado_id" integer NOT NULL,
  CONSTRAINT "marcaje_id_cliente_key" UNIQUE (id_cliente),
  CONSTRAINT "marcaje_pkey" PRIMARY KEY (id)
);

ALTER TABLE "public"."marcaje"
  ENABLE ROW LEVEL SECURITY;

CREATE TABLE "public"."notificacion" (
  "id"              integer GENERATED ALWAYS AS IDENTITY NOT NULL,
  "destinatario_id" integer NOT NULL,
  CONSTRAINT "notificacion_pkey" PRIMARY KEY (id)
);

ALTER TABLE "public"."notificacion"
  ENABLE ROW LEVEL SECURITY;

CREATE TABLE "public"."organizacion" (
  "id"                                      smallint               NOT NULL DEFAULT 1,
  "nombre"                                  character varying(120) NOT NULL,
  "zona_horaria"                            character varying(100) NOT NULL DEFAULT 'America/Santo_Domingo'::character varying,
  "max_horas_jornada"                       integer                NOT NULL,
  "tolerancia_discrepancia_min"             integer                NOT NULL,
  "antiguedad_max_marcaje_offline_horas"    integer                NOT NULL,
  "plazo_reporte_horas_extra_dias"          integer                NOT NULL,
  "plazo_respuesta_supervisor_dias_habiles" integer                NOT NULL,
  "recargo_diurna_pct"                      integer                NOT NULL,
  "recargo_nocturna_pct"                    integer                NOT NULL,
  "recargo_feriado_pct"                     integer                NOT NULL,
  "intentos_max_login"                      integer                NOT NULL,
  "bloqueo_min"                             integer                NOT NULL,
  "vigencia_token_activacion_horas"         integer                NOT NULL,
  "vigencia_token_restablecimiento_minutos" integer                NOT NULL,
  "dias_retencion_fotos"                    integer                NOT NULL,
  "tamano_max_foto_kb"                      integer                NOT NULL,
  "geolocalizacion_obligatoria"             boolean                NOT NULL,
  "bloquear_fuera_de_geocerca"              boolean                NOT NULL,
  "precision_max_geolocalizacion_m"         integer                NOT NULL,
  CONSTRAINT "ck_organizacion_fila_unica" CHECK ((id = 1)),
  CONSTRAINT "organizacion_pkey" PRIMARY KEY (id)
);

ALTER TABLE "public"."organizacion"
  ENABLE ROW LEVEL SECURITY;

CREATE TABLE "public"."saldo_vacaciones" (
  "id"                    integer GENERATED ALWAYS AS IDENTITY NOT NULL,
  "empleado_id"           integer NOT NULL,
  "periodo_inicio"        date    NOT NULL,
  "dias_correspondientes" integer NOT NULL,
  "dias_reservados"       integer NOT NULL DEFAULT 0,
  "dias_disfrutados"      integer NOT NULL DEFAULT 0,
  "periodo_fin"           date    GENERATED ALWAYS AS
    (((make_date(((EXTRACT(year FROM periodo_inicio))::integer + 1), (EXTRACT(month FROM periodo_inicio))::integer, 1) + ((EXTRACT(day FROM periodo_inicio))::integer - 1)) - 1))
    STORED,
  CONSTRAINT "ck_saldo_dias" CHECK (((dias_correspondientes >= 0) AND (dias_reservados >= 0) AND (dias_disfrutados >= 0))),
  CONSTRAINT "saldo_vacaciones_pkey" PRIMARY KEY (id),
  CONSTRAINT "uq_saldo_periodo" UNIQUE (empleado_id, periodo_inicio)
);

ALTER TABLE "public"."saldo_vacaciones"
  ENABLE ROW LEVEL SECURITY;

CREATE TABLE "public"."solicitud" (
  "id"                     integer GENERATED ALWAYS AS IDENTITY NOT NULL,
  "empleado_id"            integer NOT NULL,
  "supervisor_asignado_id" integer,
  CONSTRAINT "solicitud_pkey" PRIMARY KEY (id)
);

ALTER TABLE "public"."solicitud"
  ENABLE ROW LEVEL SECURITY;

CREATE TABLE "public"."tipo_permiso" (
  "id"                   integer                GENERATED ALWAYS AS IDENTITY NOT NULL,
  "nombre"               character varying(100) NOT NULL,
  "exige_documento"      boolean                NOT NULL DEFAULT false,
  "descuenta_vacaciones" boolean                NOT NULL DEFAULT false,
  CONSTRAINT "tipo_permiso_nombre_key" UNIQUE (nombre),
  CONSTRAINT "tipo_permiso_pkey" PRIMARY KEY (id)
);

ALTER TABLE "public"."tipo_permiso"
  ENABLE ROW LEVEL SECURITY;

CREATE TABLE "public"."token_cuenta" (
  "id"          integer GENERATED ALWAYS AS IDENTITY NOT NULL,
  "empleado_id" integer NOT NULL,
  CONSTRAINT "token_cuenta_pkey" PRIMARY KEY (id)
);

ALTER TABLE "public"."token_cuenta"
  ENABLE ROW LEVEL SECURITY;

CREATE TABLE "public"."ubicacion_trabajo" (
  "id"        integer                  GENERATED ALWAYS AS IDENTITY NOT NULL,
  "nombre"    character varying(100)   NOT NULL,
  "direccion" character varying(255)   NOT NULL,
  "latitud"   numeric(9,6)             NOT NULL,
  "longitud"  numeric(9,6)             NOT NULL,
  "radio_m"   integer                  NOT NULL,
  "activa"    boolean                  NOT NULL DEFAULT true,
  "creada_en" timestamp with time zone NOT NULL DEFAULT now(),
  CONSTRAINT "ck_ubicacion_geo"
    CHECK
    (((radio_m > 0) AND ((latitud >= ('-90'::integer)::numeric) AND (latitud <= (90)::numeric)) AND ((longitud >= ('-180'::integer)::numeric) AND (longitud <= (180)::numeric)))),
  CONSTRAINT "ubicacion_trabajo_nombre_key" UNIQUE (nombre),
  CONSTRAINT "ubicacion_trabajo_pkey" PRIMARY KEY (id)
);

ALTER TABLE "public"."ubicacion_trabajo"
  ENABLE ROW LEVEL SECURITY;

CREATE TABLE "public"."usuario" (
  "empleado_id" integer NOT NULL,
  CONSTRAINT "usuario_pkey" PRIMARY KEY (empleado_id)
);

ALTER TABLE "public"."usuario"
  ENABLE ROW LEVEL SECURITY;

CREATE TYPE "public"."clasificacion_hora_extra" AS ENUM (
  'diurna',
  'nocturna',
  'feriado'
);

ALTER TABLE "public"."hora_extra"
  ADD COLUMN "clasificacion" public.clasificacion_hora_extra NOT NULL;

ALTER TABLE "public"."hora_extra"
  ADD COLUMN "advertencia_sin_marcaje" boolean NOT NULL DEFAULT false;

ALTER TABLE "public"."hora_extra"
  ADD COLUMN "creada_en" timestamp WITH time zone NOT NULL DEFAULT now();

CREATE TYPE "public"."decision_nivel" AS ENUM (
  'aprobada',
  'rechazada'
);

CREATE TYPE "public"."duracion_permiso" AS ENUM (
  'dia_completo',
  'por_horas'
);

CREATE TYPE "public"."estado_aprobacion" AS ENUM (
  'pendiente_supervisor',
  'pendiente_rrhh',
  'aprobada',
  'rechazada',
  'cancelada'
);

ALTER TABLE "public"."hora_extra"
  ADD COLUMN "estado" public.estado_aprobacion NOT NULL;

ALTER TABLE "public"."hora_extra"
  ADD COLUMN "cancelada_por" integer;

ALTER TABLE "public"."hora_extra"
  ADD COLUMN "cancelada_en" timestamp WITH time zone;

ALTER TABLE "public"."hora_extra"
  ADD COLUMN "motivo_cancelacion" text;

ALTER TABLE "public"."hora_extra"
  ADD COLUMN "total_horas" numeric(4,2) GENERATED ALWAYS AS (round(((EXTRACT(epoch FROM (hora_fin - hora_inicio)) / 3600.0) + (
CASE
    WHEN (hora_fin < hora_inicio) THEN 24
    ELSE 0
END)::numeric), 2)) STORED;

CREATE TYPE "public"."estado_asistencia" AS ENUM (
  'puntual',
  'tardanza',
  'incompleta',
  'ausente',
  'justificada'
);

ALTER TABLE "public"."asistencia_dia"
  ADD COLUMN "estado" public.estado_asistencia NOT NULL;

ALTER TABLE "public"."asistencia_dia"
  ADD COLUMN "solicitud_justificante_id" integer;

CREATE TYPE "public"."estado_empleado" AS ENUM (
  'activo',
  'suspendido',
  'inactivo'
);

ALTER TABLE "public"."empleado"
  ADD COLUMN "estado" public.estado_empleado NOT NULL;

ALTER TABLE "public"."empleado"
  ADD COLUMN "fecha_baja" date;

CREATE TYPE "public"."estado_geolocalizacion" AS ENUM (
  'dentro_geocerca',
  'fuera_de_geocerca',
  'precision_insuficiente',
  'permiso_denegado',
  'no_disponible',
  'no_requerida'
);

CREATE TYPE "public"."estado_incidencia" AS ENUM (
  'pendiente',
  'revisada'
);

CREATE TYPE "public"."estado_solicitud" AS ENUM (
  'pendiente_supervisor',
  'pendiente_rrhh',
  'aprobada',
  'rechazada',
  'cancelada'
);

CREATE TYPE "public"."estado_sync" AS ENUM (
  'pendiente',
  'sincronizado',
  'rechazado'
);

CREATE TYPE "public"."motivo_baja" AS ENUM (
  'renuncia',
  'despido',
  'desahucio',
  'dimision',
  'fin_contrato',
  'mutuo_acuerdo',
  'jubilacion',
  'fallecimiento',
  'otro'
);

ALTER TABLE "public"."empleado"
  ADD COLUMN "motivo_baja" public.motivo_baja;

CREATE TYPE "public"."nivel_decision" AS ENUM (
  'supervisor',
  'rrhh'
);

ALTER TABLE "public"."decision_hora_extra"
  ADD COLUMN "nivel" public.nivel_decision NOT NULL;

ALTER TABLE "public"."decision_hora_extra"
  ADD COLUMN "decision" public.decision_nivel NOT NULL;

ALTER TABLE "public"."decision_hora_extra"
  ADD COLUMN "decisor_id" integer NOT NULL;

ALTER TABLE "public"."decision_hora_extra"
  ADD COLUMN "decidido_en" timestamp WITH time zone NOT NULL DEFAULT now();

ALTER TABLE "public"."decision_hora_extra"
  ADD COLUMN "motivo" text;

ALTER TABLE "public"."decision_solicitud"
  ADD COLUMN "nivel" public.nivel_decision NOT NULL;

ALTER TABLE "public"."decision_solicitud"
  ADD COLUMN "decision" public.decision_nivel NOT NULL;

ALTER TABLE "public"."decision_solicitud"
  ADD COLUMN "decisor_id" integer NOT NULL;

ALTER TABLE "public"."decision_solicitud"
  ADD COLUMN "decidido_en" timestamp WITH time zone NOT NULL DEFAULT now();

ALTER TABLE "public"."decision_solicitud"
  ADD COLUMN "motivo_rechazo" text;

CREATE TYPE "public"."origen_marcaje" AS ENUM (
  'en_linea',
  'offline'
);

CREATE TYPE "public"."proposito_token" AS ENUM (
  'activacion',
  'restablecimiento'
);

ALTER TABLE "public"."token_cuenta"
  ADD COLUMN "proposito" public.proposito_token NOT NULL;

ALTER TABLE "public"."token_cuenta"
  ADD COLUMN "token_hash" character varying(255) NOT NULL;

ALTER TABLE "public"."token_cuenta"
  ADD COLUMN "creado_en" timestamp WITH time zone NOT NULL DEFAULT now();

ALTER TABLE "public"."token_cuenta"
  ADD COLUMN "vence_en" timestamp WITH time zone NOT NULL;

ALTER TABLE "public"."token_cuenta"
  ADD COLUMN "usado_en" timestamp WITH time zone;

CREATE TYPE "public"."rol_usuario" AS ENUM (
  'empleado',
  'supervisor',
  'rrhh'
);

ALTER TABLE "public"."usuario"
  ADD COLUMN "rol" public.rol_usuario NOT NULL;

ALTER TABLE "public"."usuario"
  ADD COLUMN "password_hash" character varying(255) NOT NULL;

ALTER TABLE "public"."usuario"
  ADD COLUMN "intentos_fallidos" integer NOT NULL DEFAULT 0;

ALTER TABLE "public"."usuario"
  ADD COLUMN "bloqueado_hasta" timestamp WITH time zone;

ALTER TABLE "public"."usuario"
  ADD COLUMN "ultimo_acceso" timestamp WITH time zone;

ALTER TABLE "public"."usuario"
  ADD COLUMN "aviso_privacidad_aceptado_en" timestamp WITH time zone;

CREATE TYPE "public"."tipo_incidencia" AS ENUM (
  'tardanza',
  'ausencia',
  'marcaje_incompleto',
  'discrepancia_hora',
  'fuera_de_geocerca',
  'sin_geolocalizacion',
  'precision_insuficiente'
);

ALTER TABLE "public"."incidencia"
  ADD COLUMN "tipo" public.tipo_incidencia NOT NULL;

ALTER TABLE "public"."incidencia"
  ADD COLUMN "marcaje_id" integer;

ALTER TABLE "public"."incidencia"
  ADD COLUMN "creada_en" timestamp WITH time zone NOT NULL DEFAULT now();

ALTER TABLE "public"."incidencia"
  ADD COLUMN "estado" public.estado_incidencia NOT NULL;

ALTER TABLE "public"."incidencia"
  ADD COLUMN "revisada_por" integer;

ALTER TABLE "public"."incidencia"
  ADD COLUMN "revisada_en" timestamp WITH time zone;

ALTER TABLE "public"."incidencia"
  ADD COLUMN "nota_revision" text;

CREATE TYPE "public"."tipo_marcaje" AS ENUM (
  'entrada',
  'salida'
);

ALTER TABLE "public"."marcaje"
  ADD COLUMN "tipo" public.tipo_marcaje NOT NULL;

ALTER TABLE "public"."marcaje"
  ADD COLUMN "hora_dispositivo" timestamp WITH time zone NOT NULL;

ALTER TABLE "public"."marcaje"
  ADD COLUMN "hora_servidor" timestamp WITH time zone NOT NULL DEFAULT now();

ALTER TABLE "public"."marcaje"
  ADD COLUMN "discrepancia_hora" boolean NOT NULL DEFAULT false;

ALTER TABLE "public"."marcaje"
  ADD COLUMN "origen" public.origen_marcaje NOT NULL;

ALTER TABLE "public"."marcaje"
  ADD COLUMN "estado_sync" public.estado_sync NOT NULL;

ALTER TABLE "public"."marcaje"
  ADD COLUMN "fecha_jornada" date NOT NULL;

ALTER TABLE "public"."marcaje"
  ADD COLUMN "foto_referencia_ruta" character varying(255);

ALTER TABLE "public"."marcaje"
  ADD COLUMN "foto_referencia_actualizada_en" timestamp WITH time zone;

ALTER TABLE "public"."marcaje"
  ADD COLUMN "estado_geolocalizacion" public.estado_geolocalizacion NOT NULL;

ALTER TABLE "public"."marcaje"
  ADD COLUMN "ubicacion_id" integer;

ALTER TABLE "public"."marcaje"
  ADD COLUMN "diferencia_segundos" bigint GENERATED ALWAYS AS ((round(EXTRACT(epoch FROM (hora_servidor - hora_dispositivo))))::bigint) STORED;

CREATE TYPE "public"."tipo_notificacion" AS ENUM (
  'solicitud_pendiente_revision',
  'solicitud_aprobada',
  'solicitud_rechazada',
  'solicitud_cancelada',
  'solicitud_atrasada',
  'hora_extra_pendiente_revision',
  'hora_extra_aprobada',
  'hora_extra_rechazada',
  'hora_extra_cancelada',
  'hora_extra_atrasada',
  'incidencia_pendiente_revision',
  'supervisor_reasignado',
  'cuenta_activacion',
  'cuenta_restablecimiento'
);

ALTER TABLE "public"."notificacion"
  ADD COLUMN "tipo" public.tipo_notificacion NOT NULL;

ALTER TABLE "public"."notificacion"
  ADD COLUMN "titulo" character varying(150) NOT NULL;

ALTER TABLE "public"."notificacion"
  ADD COLUMN "mensaje" text NOT NULL;

ALTER TABLE "public"."notificacion"
  ADD COLUMN "creada_en" timestamp WITH time zone NOT NULL DEFAULT now();

ALTER TABLE "public"."notificacion"
  ADD COLUMN "solicitud_id" integer;

ALTER TABLE "public"."notificacion"
  ADD COLUMN "hora_extra_id" integer;

ALTER TABLE "public"."notificacion"
  ADD COLUMN "incidencia_id" integer;

ALTER TABLE "public"."notificacion"
  ADD COLUMN "leida_en" timestamp WITH time zone;

ALTER TABLE "public"."notificacion"
  ADD COLUMN "correo_enviado_en" timestamp WITH time zone;

ALTER TABLE "public"."notificacion"
  ADD COLUMN "correo_error" text;

CREATE TYPE "public"."tipo_solicitud" AS ENUM (
  'vacaciones',
  'permiso'
);

ALTER TABLE "public"."solicitud"
  ADD COLUMN "tipo" public.tipo_solicitud NOT NULL;

ALTER TABLE "public"."solicitud"
  ADD COLUMN "tipo_permiso_id" integer;

ALTER TABLE "public"."solicitud"
  ADD COLUMN "fecha_inicio" date NOT NULL;

ALTER TABLE "public"."solicitud"
  ADD COLUMN "fecha_fin" date NOT NULL;

ALTER TABLE "public"."solicitud"
  ADD COLUMN "duracion" public.duracion_permiso NOT NULL;

ALTER TABLE "public"."solicitud"
  ADD COLUMN "hora_inicio" time WITHOUT time zone;

ALTER TABLE "public"."solicitud"
  ADD COLUMN "hora_fin" time WITHOUT time zone;

ALTER TABLE "public"."solicitud"
  ADD COLUMN "cantidad_dias" integer NOT NULL;

ALTER TABLE "public"."solicitud"
  ADD COLUMN "motivo" text;

ALTER TABLE "public"."solicitud"
  ADD COLUMN "creada_en" timestamp WITH time zone NOT NULL DEFAULT now();

ALTER TABLE "public"."solicitud"
  ADD COLUMN "estado" public.estado_solicitud NOT NULL;

ALTER TABLE "public"."solicitud"
  ADD COLUMN "cancelada_por" integer;

ALTER TABLE "public"."solicitud"
  ADD COLUMN "cancelada_en" timestamp WITH time zone;

ALTER TABLE "public"."solicitud"
  ADD COLUMN "motivo_cancelacion" text;

ALTER TABLE "public"."solicitud"
  ADD COLUMN "total_horas" numeric(4,2) GENERATED ALWAYS AS (
CASE
    WHEN ((hora_inicio IS NOT NULL) AND (hora_fin IS NOT NULL)) THEN round((EXTRACT(epoch FROM (hora_fin - hora_inicio)) / 3600.0), 2)
    ELSE 0.00
END) STORED;

CREATE OR REPLACE FUNCTION public.fn_sin_autodecision()
  RETURNS TRIGGER
  LANGUAGE plpgsql
  AS $function$
DECLARE
    solicitante INT;
BEGIN
    IF TG_TABLE_NAME = 'decision_solicitud' THEN
        SELECT empleado_id INTO solicitante
        FROM solicitud
        WHERE id = NEW.solicitud_id;
    ELSE
        SELECT empleado_id INTO solicitante
        FROM hora_extra
        WHERE id = NEW.hora_extra_id;
    END IF;

    IF solicitante = NEW.decisor_id THEN
        RAISE EXCEPTION 'Un empleado no puede decidir su propia solicitud';
    END IF;

    RETURN NEW;
END;
$function$;

CREATE OR REPLACE FUNCTION public.rls_auto_enable()
  RETURNS event_trigger
  LANGUAGE plpgsql
  SECURITY DEFINER
  SET search_path TO 'pg_catalog'
  AS $function$
DECLARE
  cmd record;
  tbl name;
BEGIN
  FOR cmd IN
    SELECT *
    FROM pg_event_trigger_ddl_commands()
    WHERE command_tag IN ('CREATE TABLE', 'CREATE TABLE AS', 'SELECT INTO')
      AND object_type IN ('table','partitioned table')
  LOOP
     IF cmd.schema_name IS NOT NULL AND cmd.schema_name IN ('public') AND cmd.schema_name NOT IN ('pg_catalog','information_schema') AND cmd.schema_name NOT LIKE 'pg_toast%' AND cmd.schema_name NOT LIKE 'pg_temp%' THEN
      BEGIN
        SELECT c.relname INTO tbl FROM pg_catalog.pg_class c WHERE c.oid = cmd.objid;
        EXECUTE format('alter table if exists %I.%I enable row level security', cmd.schema_name, tbl);
        RAISE LOG 'rls_auto_enable: enabled RLS on %', cmd.object_identity;
      EXCEPTION
        WHEN OTHERS THEN
          RAISE LOG 'rls_auto_enable: failed to enable RLS on %', cmd.object_identity;
      END;
     ELSE
        RAISE LOG 'rls_auto_enable: skip % (either system schema or not in enforced list: %.)', cmd.object_identity, cmd.schema_name;
     END IF;
  END LOOP;
END;
$function$;

ALTER TABLE "public"."decision_hora_extra"
  ADD CONSTRAINT "ck_decision_he_motivo" CHECK (((decision <> 'rechazada'::public.decision_nivel) OR (motivo IS NOT NULL)));

ALTER TABLE "public"."decision_hora_extra"
  ADD CONSTRAINT "decision_hora_extra_pkey" PRIMARY KEY (hora_extra_id, nivel);

ALTER TABLE "public"."decision_solicitud"
  ADD CONSTRAINT "ck_decision_sol_motivo" CHECK (((decision <> 'rechazada'::public.decision_nivel) OR (motivo_rechazo IS NOT NULL)));

ALTER TABLE "public"."decision_solicitud"
  ADD CONSTRAINT "decision_solicitud_pkey" PRIMARY KEY (solicitud_id, nivel);

ALTER TABLE "public"."cargo"
  ADD CONSTRAINT "cargo_departamento_id_fkey" FOREIGN KEY (departamento_id) REFERENCES public.departamento(id);

ALTER TABLE "public"."empleado"
  ADD CONSTRAINT "ck_empleado_baja" CHECK ((((fecha_baja IS NULL) = (motivo_baja IS NULL)) AND ((fecha_baja IS NULL) OR (fecha_baja >= fecha_ingreso))));

ALTER TABLE "public"."empleado"
  ADD CONSTRAINT "empleado_cargo_id_fkey" FOREIGN KEY (cargo_id) REFERENCES public.cargo(id);

ALTER TABLE "public"."ajuste_saldo"
  ADD CONSTRAINT "ajuste_saldo_ajustado_por_fkey" FOREIGN KEY (ajustado_por) REFERENCES public.empleado(id);

ALTER TABLE "public"."asistencia_dia"
  ADD CONSTRAINT "asistencia_dia_empleado_id_fkey" FOREIGN KEY (empleado_id) REFERENCES public.empleado(id);

ALTER TABLE "public"."auditoria"
  ADD CONSTRAINT "auditoria_actor_id_fkey" FOREIGN KEY (actor_id) REFERENCES public.empleado(id);

ALTER TABLE "public"."decision_hora_extra"
  ADD CONSTRAINT "decision_hora_extra_decisor_id_fkey" FOREIGN KEY (decisor_id) REFERENCES public.empleado(id);

ALTER TABLE "public"."decision_solicitud"
  ADD CONSTRAINT "decision_solicitud_decisor_id_fkey" FOREIGN KEY (decisor_id) REFERENCES public.empleado(id);

ALTER TABLE "public"."departamento"
  ADD CONSTRAINT "fk_departamento_supervisor" FOREIGN KEY (supervisor_id) REFERENCES public.empleado(id);

ALTER TABLE "public"."documento_respaldo"
  ADD CONSTRAINT "documento_respaldo_subido_por_fkey" FOREIGN KEY (subido_por) REFERENCES public.empleado(id);

ALTER TABLE "public"."hora_extra"
  ADD CONSTRAINT "ck_hora_extra_cancelacion" CHECK (((estado <> 'cancelada'::public.estado_aprobacion) OR ((cancelada_por IS NOT NULL) AND (cancelada_en IS NOT NULL))));

ALTER TABLE "public"."hora_extra"
  ADD CONSTRAINT "hora_extra_cancelada_por_fkey" FOREIGN KEY (cancelada_por) REFERENCES public.empleado(id);

ALTER TABLE "public"."hora_extra"
  ADD CONSTRAINT "hora_extra_empleado_id_fkey" FOREIGN KEY (empleado_id) REFERENCES public.empleado(id);

ALTER TABLE "public"."decision_hora_extra"
  ADD CONSTRAINT "decision_hora_extra_hora_extra_id_fkey" FOREIGN KEY (hora_extra_id) REFERENCES public.hora_extra(id);

ALTER TABLE "public"."documento_respaldo"
  ADD CONSTRAINT "documento_respaldo_hora_extra_id_fkey" FOREIGN KEY (hora_extra_id) REFERENCES public.hora_extra(id);

ALTER TABLE "public"."hora_extra"
  ADD CONSTRAINT "hora_extra_supervisor_asignado_id_fkey" FOREIGN KEY (supervisor_asignado_id) REFERENCES public.empleado(id);

ALTER TABLE "public"."incidencia"
  ADD CONSTRAINT "ck_incidencia_revision" CHECK (((estado <> 'revisada'::public.estado_incidencia) OR ((revisada_por IS NOT NULL) AND (revisada_en IS
    NOT NULL) AND (nota_revision IS NOT NULL))));

ALTER TABLE "public"."incidencia"
  ADD CONSTRAINT "incidencia_empleado_id_fkey" FOREIGN KEY (empleado_id) REFERENCES public.empleado(id);

ALTER TABLE "public"."incidencia"
  ADD CONSTRAINT "incidencia_revisada_por_fkey" FOREIGN KEY (revisada_por) REFERENCES public.empleado(id);

ALTER TABLE "public"."asistencia_dia"
  ADD CONSTRAINT "asistencia_dia_jornada_id_fkey" FOREIGN KEY (jornada_id) REFERENCES public.jornada(id);

ALTER TABLE "public"."empleado"
  ADD CONSTRAINT "empleado_jornada_id_fkey" FOREIGN KEY (jornada_id) REFERENCES public.jornada(id);

ALTER TABLE "public"."jornada_dia"
  ADD CONSTRAINT "jornada_dia_jornada_id_fkey" FOREIGN KEY (jornada_id) REFERENCES public.jornada(id);

ALTER TABLE "public"."marcaje"
  ADD CONSTRAINT "marcaje_empleado_id_fkey" FOREIGN KEY (empleado_id) REFERENCES public.empleado(id);

ALTER TABLE "public"."asistencia_dia"
  ADD CONSTRAINT "asistencia_dia_entrada_marcaje_id_fkey" FOREIGN KEY (entrada_marcaje_id) REFERENCES public.marcaje(id);

ALTER TABLE "public"."asistencia_dia"
  ADD CONSTRAINT "asistencia_dia_salida_marcaje_id_fkey" FOREIGN KEY (salida_marcaje_id) REFERENCES public.marcaje(id);

ALTER TABLE "public"."incidencia"
  ADD CONSTRAINT "incidencia_marcaje_id_fkey" FOREIGN KEY (marcaje_id) REFERENCES public.marcaje(id);

ALTER TABLE "public"."notificacion"
  ADD CONSTRAINT "ck_notificacion_origen" CHECK ((num_nonnulls(solicitud_id, hora_extra_id, incidencia_id) <= 1));

ALTER TABLE "public"."notificacion"
  ADD CONSTRAINT "notificacion_destinatario_id_fkey" FOREIGN KEY (destinatario_id) REFERENCES public.empleado(id);

ALTER TABLE "public"."notificacion"
  ADD CONSTRAINT "notificacion_hora_extra_id_fkey" FOREIGN KEY (hora_extra_id) REFERENCES public.hora_extra(id);

ALTER TABLE "public"."notificacion"
  ADD CONSTRAINT "notificacion_incidencia_id_fkey" FOREIGN KEY (incidencia_id) REFERENCES public.incidencia(id);

ALTER TABLE "public"."saldo_vacaciones"
  ADD CONSTRAINT "saldo_vacaciones_empleado_id_fkey" FOREIGN KEY (empleado_id) REFERENCES public.empleado(id);

ALTER TABLE "public"."ajuste_saldo"
  ADD CONSTRAINT "ajuste_saldo_saldo_id_fkey" FOREIGN KEY (saldo_id) REFERENCES public.saldo_vacaciones(id);

ALTER TABLE "public"."solicitud"
  ADD CONSTRAINT "ck_solicitud_cancelacion" CHECK (((estado <> 'cancelada'::public.estado_solicitud) OR ((cancelada_por IS NOT NULL) AND (cancelada_en IS NOT NULL))));

ALTER TABLE "public"."solicitud"
  ADD CONSTRAINT "ck_solicitud_dias" CHECK ((cantidad_dias >= 0));

ALTER TABLE "public"."solicitud"
  ADD CONSTRAINT "ck_solicitud_fechas" CHECK ((fecha_fin >= fecha_inicio));

ALTER TABLE "public"."solicitud"
  ADD CONSTRAINT "ck_solicitud_horas" CHECK (((duracion <> 'por_horas'::public.duracion_permiso) OR ((hora_inicio IS NOT NULL) AND (hora_fin IS
    NOT NULL) AND (hora_fin > hora_inicio))));

ALTER TABLE "public"."solicitud"
  ADD CONSTRAINT "ck_solicitud_permiso" CHECK (((tipo = 'permiso'::public.tipo_solicitud) = (tipo_permiso_id IS NOT NULL)));

ALTER TABLE "public"."solicitud"
  ADD CONSTRAINT "ck_solicitud_vacaciones" CHECK (((tipo <> 'vacaciones'::public.tipo_solicitud) OR (duracion = 'dia_completo'::public.duracion_permiso)));

ALTER TABLE "public"."solicitud"
  ADD CONSTRAINT "solicitud_cancelada_por_fkey" FOREIGN KEY (cancelada_por) REFERENCES public.empleado(id);

ALTER TABLE "public"."solicitud"
  ADD CONSTRAINT "solicitud_empleado_id_fkey" FOREIGN KEY (empleado_id) REFERENCES public.empleado(id);

ALTER TABLE "public"."asistencia_dia"
  ADD CONSTRAINT "asistencia_dia_solicitud_justificante_id_fkey" FOREIGN KEY (solicitud_justificante_id) REFERENCES public.solicitud(id);

ALTER TABLE "public"."decision_solicitud"
  ADD CONSTRAINT "decision_solicitud_solicitud_id_fkey" FOREIGN KEY (solicitud_id) REFERENCES public.solicitud(id);

ALTER TABLE "public"."documento_respaldo"
  ADD CONSTRAINT "documento_respaldo_solicitud_id_fkey" FOREIGN KEY (solicitud_id) REFERENCES public.solicitud(id);

ALTER TABLE "public"."notificacion"
  ADD CONSTRAINT "notificacion_solicitud_id_fkey" FOREIGN KEY (solicitud_id) REFERENCES public.solicitud(id);

ALTER TABLE "public"."solicitud"
  ADD CONSTRAINT "solicitud_supervisor_asignado_id_fkey" FOREIGN KEY (supervisor_asignado_id) REFERENCES public.empleado(id);

ALTER TABLE "public"."solicitud"
  ADD CONSTRAINT "solicitud_tipo_permiso_id_fkey" FOREIGN KEY (tipo_permiso_id) REFERENCES public.tipo_permiso(id);

ALTER TABLE "public"."token_cuenta"
  ADD CONSTRAINT "ck_token_vigencia" CHECK ((vence_en > creado_en));

ALTER TABLE "public"."token_cuenta"
  ADD CONSTRAINT "token_cuenta_empleado_id_fkey" FOREIGN KEY (empleado_id) REFERENCES public.empleado(id);

ALTER TABLE "public"."token_cuenta"
  ADD CONSTRAINT "token_cuenta_token_hash_key" UNIQUE (token_hash);

ALTER TABLE "public"."empleado"
  ADD CONSTRAINT "empleado_ubicacion_id_fkey" FOREIGN KEY (ubicacion_id) REFERENCES public.ubicacion_trabajo(id);

ALTER TABLE "public"."marcaje"
  ADD CONSTRAINT "marcaje_ubicacion_id_fkey" FOREIGN KEY (ubicacion_id) REFERENCES public.ubicacion_trabajo(id);

ALTER TABLE "public"."usuario"
  ADD CONSTRAINT "usuario_empleado_id_fkey" FOREIGN KEY (empleado_id) REFERENCES public.empleado(id);

CREATE INDEX ix_asistencia_fecha ON public.asistencia_dia USING btree (fecha);

CREATE INDEX ix_auditoria_entidad ON public.auditoria USING btree (entidad, entidad_id);

CREATE INDEX ix_auditoria_fecha ON public.auditoria USING btree (ocurrido_en DESC);

CREATE INDEX ix_cargo_departamento ON public.cargo USING btree (departamento_id);

CREATE INDEX ix_documento_hora_extra ON public.documento_respaldo USING btree (hora_extra_id);

CREATE INDEX ix_documento_solicitud ON public.documento_respaldo USING btree (solicitud_id);

CREATE INDEX ix_empleado_cargo ON public.empleado USING btree (cargo_id);

CREATE INDEX ix_empleado_jornada ON public.empleado USING btree (jornada_id);

CREATE INDEX ix_hora_extra_empleado ON public.hora_extra USING btree (empleado_id, estado);

CREATE INDEX ix_hora_extra_supervisor ON public.hora_extra USING btree (supervisor_asignado_id, estado);

CREATE INDEX ix_incidencia_empleado ON public.incidencia USING btree (empleado_id, fecha);

CREATE INDEX ix_incidencia_estado_fecha ON public.incidencia USING btree (estado, fecha);

CREATE INDEX ix_marcaje_empleado_fecha ON public.marcaje USING btree (empleado_id, fecha_jornada);

CREATE INDEX ix_notificacion_destinatario ON public.notificacion USING btree (destinatario_id, leida_en);

CREATE INDEX ix_solicitud_empleado ON public.solicitud USING btree (empleado_id, estado);

CREATE INDEX ix_solicitud_supervisor ON public.solicitud USING btree (supervisor_asignado_id, estado);

CREATE INDEX ix_token_empleado ON public.token_cuenta USING btree (empleado_id);

CREATE UNIQUE INDEX uq_incidencia ON public.incidencia USING btree (empleado_id, fecha, tipo, marcaje_id) NULLS NOT DISTINCT;

CREATE TRIGGER trg_sin_autodecision_he
  BEFORE INSERT OR UPDATE ON public.decision_hora_extra
  FOR EACH ROW
  EXECUTE FUNCTION public.fn_sin_autodecision();

CREATE TRIGGER trg_sin_autodecision_sol
  BEFORE INSERT OR UPDATE ON public.decision_solicitud
  FOR EACH ROW
  EXECUTE FUNCTION public.fn_sin_autodecision();

CREATE EVENT TRIGGER "ensure_rls"
  ON ddl_command_end
  WHEN TAG IN ('CREATE TABLE', 'CREATE TABLE AS', 'SELECT INTO')
  EXECUTE FUNCTION "public"."rls_auto_enable"();

GRANT EXECUTE ON FUNCTION "public"."fn_sin_autodecision"() TO PUBLIC, "anon", "authenticated";

REVOKE ALL ON FUNCTION "public"."fn_sin_autodecision"() FROM "postgres";

GRANT EXECUTE ON FUNCTION "public"."fn_sin_autodecision"() TO "postgres";

GRANT EXECUTE ON FUNCTION "public"."fn_sin_autodecision"() TO "service_role";

GRANT EXECUTE ON FUNCTION "public"."rls_auto_enable"() TO PUBLIC, "anon", "authenticated";

REVOKE ALL ON FUNCTION "public"."rls_auto_enable"() FROM "postgres";

GRANT EXECUTE ON FUNCTION "public"."rls_auto_enable"() TO "postgres";

GRANT EXECUTE ON FUNCTION "public"."rls_auto_enable"() TO "service_role";

REVOKE ALL ON SEQUENCE "public"."ajuste_saldo_id_seq" FROM "anon";

GRANT SELECT, UPDATE, USAGE ON SEQUENCE "public"."ajuste_saldo_id_seq" TO "anon";

REVOKE ALL ON SEQUENCE "public"."ajuste_saldo_id_seq" FROM "authenticated";

GRANT SELECT, UPDATE, USAGE ON SEQUENCE "public"."ajuste_saldo_id_seq" TO "authenticated";

REVOKE ALL ON SEQUENCE "public"."ajuste_saldo_id_seq" FROM "postgres";

GRANT SELECT, UPDATE, USAGE ON SEQUENCE "public"."ajuste_saldo_id_seq" TO "postgres";

REVOKE ALL ON SEQUENCE "public"."ajuste_saldo_id_seq" FROM "service_role";

GRANT SELECT, UPDATE, USAGE ON SEQUENCE "public"."ajuste_saldo_id_seq" TO "service_role";

REVOKE ALL ON SEQUENCE "public"."asistencia_dia_id_seq" FROM "anon";

GRANT SELECT, UPDATE, USAGE ON SEQUENCE "public"."asistencia_dia_id_seq" TO "anon";

REVOKE ALL ON SEQUENCE "public"."asistencia_dia_id_seq" FROM "authenticated";

GRANT SELECT, UPDATE, USAGE ON SEQUENCE "public"."asistencia_dia_id_seq" TO "authenticated";

REVOKE ALL ON SEQUENCE "public"."asistencia_dia_id_seq" FROM "postgres";

GRANT SELECT, UPDATE, USAGE ON SEQUENCE "public"."asistencia_dia_id_seq" TO "postgres";

REVOKE ALL ON SEQUENCE "public"."asistencia_dia_id_seq" FROM "service_role";

GRANT SELECT, UPDATE, USAGE ON SEQUENCE "public"."asistencia_dia_id_seq" TO "service_role";

REVOKE ALL ON SEQUENCE "public"."auditoria_id_seq" FROM "anon";

GRANT SELECT, UPDATE, USAGE ON SEQUENCE "public"."auditoria_id_seq" TO "anon";

REVOKE ALL ON SEQUENCE "public"."auditoria_id_seq" FROM "authenticated";

GRANT SELECT, UPDATE, USAGE ON SEQUENCE "public"."auditoria_id_seq" TO "authenticated";

REVOKE ALL ON SEQUENCE "public"."auditoria_id_seq" FROM "postgres";

GRANT SELECT, UPDATE, USAGE ON SEQUENCE "public"."auditoria_id_seq" TO "postgres";

REVOKE ALL ON SEQUENCE "public"."auditoria_id_seq" FROM "service_role";

GRANT SELECT, UPDATE, USAGE ON SEQUENCE "public"."auditoria_id_seq" TO "service_role";

REVOKE ALL ON SEQUENCE "public"."cargo_id_seq" FROM "anon";

GRANT SELECT, UPDATE, USAGE ON SEQUENCE "public"."cargo_id_seq" TO "anon";

REVOKE ALL ON SEQUENCE "public"."cargo_id_seq" FROM "authenticated";

GRANT SELECT, UPDATE, USAGE ON SEQUENCE "public"."cargo_id_seq" TO "authenticated";

REVOKE ALL ON SEQUENCE "public"."cargo_id_seq" FROM "postgres";

GRANT SELECT, UPDATE, USAGE ON SEQUENCE "public"."cargo_id_seq" TO "postgres";

REVOKE ALL ON SEQUENCE "public"."cargo_id_seq" FROM "service_role";

GRANT SELECT, UPDATE, USAGE ON SEQUENCE "public"."cargo_id_seq" TO "service_role";

REVOKE ALL ON SEQUENCE "public"."departamento_id_seq" FROM "anon";

GRANT SELECT, UPDATE, USAGE ON SEQUENCE "public"."departamento_id_seq" TO "anon";

REVOKE ALL ON SEQUENCE "public"."departamento_id_seq" FROM "authenticated";

GRANT SELECT, UPDATE, USAGE ON SEQUENCE "public"."departamento_id_seq" TO "authenticated";

REVOKE ALL ON SEQUENCE "public"."departamento_id_seq" FROM "postgres";

GRANT SELECT, UPDATE, USAGE ON SEQUENCE "public"."departamento_id_seq" TO "postgres";

REVOKE ALL ON SEQUENCE "public"."departamento_id_seq" FROM "service_role";

GRANT SELECT, UPDATE, USAGE ON SEQUENCE "public"."departamento_id_seq" TO "service_role";

REVOKE ALL ON SEQUENCE "public"."documento_respaldo_id_seq" FROM "anon";

GRANT SELECT, UPDATE, USAGE ON SEQUENCE "public"."documento_respaldo_id_seq" TO "anon";

REVOKE ALL ON SEQUENCE "public"."documento_respaldo_id_seq" FROM "authenticated";

GRANT SELECT, UPDATE, USAGE ON SEQUENCE "public"."documento_respaldo_id_seq" TO "authenticated";

REVOKE ALL ON SEQUENCE "public"."documento_respaldo_id_seq" FROM "postgres";

GRANT SELECT, UPDATE, USAGE ON SEQUENCE "public"."documento_respaldo_id_seq" TO "postgres";

REVOKE ALL ON SEQUENCE "public"."documento_respaldo_id_seq" FROM "service_role";

GRANT SELECT, UPDATE, USAGE ON SEQUENCE "public"."documento_respaldo_id_seq" TO "service_role";

REVOKE ALL ON SEQUENCE "public"."empleado_id_seq" FROM "anon";

GRANT SELECT, UPDATE, USAGE ON SEQUENCE "public"."empleado_id_seq" TO "anon";

REVOKE ALL ON SEQUENCE "public"."empleado_id_seq" FROM "authenticated";

GRANT SELECT, UPDATE, USAGE ON SEQUENCE "public"."empleado_id_seq" TO "authenticated";

REVOKE ALL ON SEQUENCE "public"."empleado_id_seq" FROM "postgres";

GRANT SELECT, UPDATE, USAGE ON SEQUENCE "public"."empleado_id_seq" TO "postgres";

REVOKE ALL ON SEQUENCE "public"."empleado_id_seq" FROM "service_role";

GRANT SELECT, UPDATE, USAGE ON SEQUENCE "public"."empleado_id_seq" TO "service_role";

REVOKE ALL ON SEQUENCE "public"."hora_extra_id_seq" FROM "anon";

GRANT SELECT, UPDATE, USAGE ON SEQUENCE "public"."hora_extra_id_seq" TO "anon";

REVOKE ALL ON SEQUENCE "public"."hora_extra_id_seq" FROM "authenticated";

GRANT SELECT, UPDATE, USAGE ON SEQUENCE "public"."hora_extra_id_seq" TO "authenticated";

REVOKE ALL ON SEQUENCE "public"."hora_extra_id_seq" FROM "postgres";

GRANT SELECT, UPDATE, USAGE ON SEQUENCE "public"."hora_extra_id_seq" TO "postgres";

REVOKE ALL ON SEQUENCE "public"."hora_extra_id_seq" FROM "service_role";

GRANT SELECT, UPDATE, USAGE ON SEQUENCE "public"."hora_extra_id_seq" TO "service_role";

REVOKE ALL ON SEQUENCE "public"."incidencia_id_seq" FROM "anon";

GRANT SELECT, UPDATE, USAGE ON SEQUENCE "public"."incidencia_id_seq" TO "anon";

REVOKE ALL ON SEQUENCE "public"."incidencia_id_seq" FROM "authenticated";

GRANT SELECT, UPDATE, USAGE ON SEQUENCE "public"."incidencia_id_seq" TO "authenticated";

REVOKE ALL ON SEQUENCE "public"."incidencia_id_seq" FROM "postgres";

GRANT SELECT, UPDATE, USAGE ON SEQUENCE "public"."incidencia_id_seq" TO "postgres";

REVOKE ALL ON SEQUENCE "public"."incidencia_id_seq" FROM "service_role";

GRANT SELECT, UPDATE, USAGE ON SEQUENCE "public"."incidencia_id_seq" TO "service_role";

REVOKE ALL ON SEQUENCE "public"."jornada_id_seq" FROM "anon";

GRANT SELECT, UPDATE, USAGE ON SEQUENCE "public"."jornada_id_seq" TO "anon";

REVOKE ALL ON SEQUENCE "public"."jornada_id_seq" FROM "authenticated";

GRANT SELECT, UPDATE, USAGE ON SEQUENCE "public"."jornada_id_seq" TO "authenticated";

REVOKE ALL ON SEQUENCE "public"."jornada_id_seq" FROM "postgres";

GRANT SELECT, UPDATE, USAGE ON SEQUENCE "public"."jornada_id_seq" TO "postgres";

REVOKE ALL ON SEQUENCE "public"."jornada_id_seq" FROM "service_role";

GRANT SELECT, UPDATE, USAGE ON SEQUENCE "public"."jornada_id_seq" TO "service_role";

REVOKE ALL ON SEQUENCE "public"."marcaje_id_seq" FROM "anon";

GRANT SELECT, UPDATE, USAGE ON SEQUENCE "public"."marcaje_id_seq" TO "anon";

REVOKE ALL ON SEQUENCE "public"."marcaje_id_seq" FROM "authenticated";

GRANT SELECT, UPDATE, USAGE ON SEQUENCE "public"."marcaje_id_seq" TO "authenticated";

REVOKE ALL ON SEQUENCE "public"."marcaje_id_seq" FROM "postgres";

GRANT SELECT, UPDATE, USAGE ON SEQUENCE "public"."marcaje_id_seq" TO "postgres";

REVOKE ALL ON SEQUENCE "public"."marcaje_id_seq" FROM "service_role";

GRANT SELECT, UPDATE, USAGE ON SEQUENCE "public"."marcaje_id_seq" TO "service_role";

REVOKE ALL ON SEQUENCE "public"."notificacion_id_seq" FROM "anon";

GRANT SELECT, UPDATE, USAGE ON SEQUENCE "public"."notificacion_id_seq" TO "anon";

REVOKE ALL ON SEQUENCE "public"."notificacion_id_seq" FROM "authenticated";

GRANT SELECT, UPDATE, USAGE ON SEQUENCE "public"."notificacion_id_seq" TO "authenticated";

REVOKE ALL ON SEQUENCE "public"."notificacion_id_seq" FROM "postgres";

GRANT SELECT, UPDATE, USAGE ON SEQUENCE "public"."notificacion_id_seq" TO "postgres";

REVOKE ALL ON SEQUENCE "public"."notificacion_id_seq" FROM "service_role";

GRANT SELECT, UPDATE, USAGE ON SEQUENCE "public"."notificacion_id_seq" TO "service_role";

REVOKE ALL ON SEQUENCE "public"."saldo_vacaciones_id_seq" FROM "anon";

GRANT SELECT, UPDATE, USAGE ON SEQUENCE "public"."saldo_vacaciones_id_seq" TO "anon";

REVOKE ALL ON SEQUENCE "public"."saldo_vacaciones_id_seq" FROM "authenticated";

GRANT SELECT, UPDATE, USAGE ON SEQUENCE "public"."saldo_vacaciones_id_seq" TO "authenticated";

REVOKE ALL ON SEQUENCE "public"."saldo_vacaciones_id_seq" FROM "postgres";

GRANT SELECT, UPDATE, USAGE ON SEQUENCE "public"."saldo_vacaciones_id_seq" TO "postgres";

REVOKE ALL ON SEQUENCE "public"."saldo_vacaciones_id_seq" FROM "service_role";

GRANT SELECT, UPDATE, USAGE ON SEQUENCE "public"."saldo_vacaciones_id_seq" TO "service_role";

REVOKE ALL ON SEQUENCE "public"."solicitud_id_seq" FROM "anon";

GRANT SELECT, UPDATE, USAGE ON SEQUENCE "public"."solicitud_id_seq" TO "anon";

REVOKE ALL ON SEQUENCE "public"."solicitud_id_seq" FROM "authenticated";

GRANT SELECT, UPDATE, USAGE ON SEQUENCE "public"."solicitud_id_seq" TO "authenticated";

REVOKE ALL ON SEQUENCE "public"."solicitud_id_seq" FROM "postgres";

GRANT SELECT, UPDATE, USAGE ON SEQUENCE "public"."solicitud_id_seq" TO "postgres";

REVOKE ALL ON SEQUENCE "public"."solicitud_id_seq" FROM "service_role";

GRANT SELECT, UPDATE, USAGE ON SEQUENCE "public"."solicitud_id_seq" TO "service_role";

REVOKE ALL ON SEQUENCE "public"."tipo_permiso_id_seq" FROM "anon";

GRANT SELECT, UPDATE, USAGE ON SEQUENCE "public"."tipo_permiso_id_seq" TO "anon";

REVOKE ALL ON SEQUENCE "public"."tipo_permiso_id_seq" FROM "authenticated";

GRANT SELECT, UPDATE, USAGE ON SEQUENCE "public"."tipo_permiso_id_seq" TO "authenticated";

REVOKE ALL ON SEQUENCE "public"."tipo_permiso_id_seq" FROM "postgres";

GRANT SELECT, UPDATE, USAGE ON SEQUENCE "public"."tipo_permiso_id_seq" TO "postgres";

REVOKE ALL ON SEQUENCE "public"."tipo_permiso_id_seq" FROM "service_role";

GRANT SELECT, UPDATE, USAGE ON SEQUENCE "public"."tipo_permiso_id_seq" TO "service_role";

REVOKE ALL ON SEQUENCE "public"."token_cuenta_id_seq" FROM "anon";

GRANT SELECT, UPDATE, USAGE ON SEQUENCE "public"."token_cuenta_id_seq" TO "anon";

REVOKE ALL ON SEQUENCE "public"."token_cuenta_id_seq" FROM "authenticated";

GRANT SELECT, UPDATE, USAGE ON SEQUENCE "public"."token_cuenta_id_seq" TO "authenticated";

REVOKE ALL ON SEQUENCE "public"."token_cuenta_id_seq" FROM "postgres";

GRANT SELECT, UPDATE, USAGE ON SEQUENCE "public"."token_cuenta_id_seq" TO "postgres";

REVOKE ALL ON SEQUENCE "public"."token_cuenta_id_seq" FROM "service_role";

GRANT SELECT, UPDATE, USAGE ON SEQUENCE "public"."token_cuenta_id_seq" TO "service_role";

REVOKE ALL ON SEQUENCE "public"."ubicacion_trabajo_id_seq" FROM "anon";

GRANT SELECT, UPDATE, USAGE ON SEQUENCE "public"."ubicacion_trabajo_id_seq" TO "anon";

REVOKE ALL ON SEQUENCE "public"."ubicacion_trabajo_id_seq" FROM "authenticated";

GRANT SELECT, UPDATE, USAGE ON SEQUENCE "public"."ubicacion_trabajo_id_seq" TO "authenticated";

REVOKE ALL ON SEQUENCE "public"."ubicacion_trabajo_id_seq" FROM "postgres";

GRANT SELECT, UPDATE, USAGE ON SEQUENCE "public"."ubicacion_trabajo_id_seq" TO "postgres";

REVOKE ALL ON SEQUENCE "public"."ubicacion_trabajo_id_seq" FROM "service_role";

GRANT SELECT, UPDATE, USAGE ON SEQUENCE "public"."ubicacion_trabajo_id_seq" TO "service_role";

GRANT DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE ON TABLE "public"."ajuste_saldo" TO "anon", "authenticated";

REVOKE ALL ON TABLE "public"."ajuste_saldo" FROM "postgres";

GRANT DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE ON TABLE "public"."ajuste_saldo" TO "postgres";

GRANT DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE ON TABLE "public"."ajuste_saldo" TO "service_role";

GRANT DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE ON TABLE "public"."asistencia_dia" TO "anon", "authenticated";

REVOKE ALL ON TABLE "public"."asistencia_dia" FROM "postgres";

GRANT DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE ON TABLE "public"."asistencia_dia" TO "postgres";

GRANT DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE ON TABLE "public"."asistencia_dia" TO "service_role";

GRANT DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE ON TABLE "public"."auditoria" TO "anon", "authenticated";

REVOKE ALL ON TABLE "public"."auditoria" FROM "postgres";

GRANT DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE ON TABLE "public"."auditoria" TO "postgres";

GRANT DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE ON TABLE "public"."auditoria" TO "service_role";

GRANT DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE ON TABLE "public"."cargo" TO "anon", "authenticated";

REVOKE ALL ON TABLE "public"."cargo" FROM "postgres";

GRANT DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE ON TABLE "public"."cargo" TO "postgres";

GRANT DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE ON TABLE "public"."cargo" TO "service_role";

GRANT DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE ON TABLE "public"."decision_hora_extra" TO "anon", "authenticated";

REVOKE ALL ON TABLE "public"."decision_hora_extra" FROM "postgres";

GRANT DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE ON TABLE "public"."decision_hora_extra" TO "postgres";

GRANT DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE ON TABLE "public"."decision_hora_extra" TO "service_role";

GRANT DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE ON TABLE "public"."decision_solicitud" TO "anon", "authenticated";

REVOKE ALL ON TABLE "public"."decision_solicitud" FROM "postgres";

GRANT DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE ON TABLE "public"."decision_solicitud" TO "postgres";

GRANT DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE ON TABLE "public"."decision_solicitud" TO "service_role";

GRANT DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE ON TABLE "public"."departamento" TO "anon", "authenticated";

REVOKE ALL ON TABLE "public"."departamento" FROM "postgres";

GRANT DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE ON TABLE "public"."departamento" TO "postgres";

GRANT DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE ON TABLE "public"."departamento" TO "service_role";

GRANT DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE ON TABLE "public"."documento_respaldo" TO "anon", "authenticated";

REVOKE ALL ON TABLE "public"."documento_respaldo" FROM "postgres";

GRANT DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE ON TABLE "public"."documento_respaldo" TO "postgres";

GRANT DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE ON TABLE "public"."documento_respaldo" TO "service_role";

GRANT DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE ON TABLE "public"."empleado" TO "anon", "authenticated";

REVOKE ALL ON TABLE "public"."empleado" FROM "postgres";

GRANT DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE ON TABLE "public"."empleado" TO "postgres";

GRANT DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE ON TABLE "public"."empleado" TO "service_role";

GRANT DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE ON TABLE "public"."escala_vacaciones" TO "anon", "authenticated";

REVOKE ALL ON TABLE "public"."escala_vacaciones" FROM "postgres";

GRANT DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE ON TABLE "public"."escala_vacaciones" TO "postgres";

GRANT DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE ON TABLE "public"."escala_vacaciones" TO "service_role";

GRANT DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE ON TABLE "public"."feriado" TO "anon", "authenticated";

REVOKE ALL ON TABLE "public"."feriado" FROM "postgres";

GRANT DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE ON TABLE "public"."feriado" TO "postgres";

GRANT DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE ON TABLE "public"."feriado" TO "service_role";

GRANT DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE ON TABLE "public"."hora_extra" TO "anon", "authenticated";

REVOKE ALL ON TABLE "public"."hora_extra" FROM "postgres";

GRANT DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE ON TABLE "public"."hora_extra" TO "postgres";

GRANT DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE ON TABLE "public"."hora_extra" TO "service_role";

GRANT DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE ON TABLE "public"."incidencia" TO "anon", "authenticated";

REVOKE ALL ON TABLE "public"."incidencia" FROM "postgres";

GRANT DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE ON TABLE "public"."incidencia" TO "postgres";

GRANT DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE ON TABLE "public"."incidencia" TO "service_role";

GRANT DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE ON TABLE "public"."jornada" TO "anon", "authenticated";

REVOKE ALL ON TABLE "public"."jornada" FROM "postgres";

GRANT DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE ON TABLE "public"."jornada" TO "postgres";

GRANT DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE ON TABLE "public"."jornada" TO "service_role";

GRANT DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE ON TABLE "public"."jornada_dia" TO "anon", "authenticated";

REVOKE ALL ON TABLE "public"."jornada_dia" FROM "postgres";

GRANT DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE ON TABLE "public"."jornada_dia" TO "postgres";

GRANT DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE ON TABLE "public"."jornada_dia" TO "service_role";

GRANT DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE ON TABLE "public"."marcaje" TO "anon", "authenticated";

REVOKE ALL ON TABLE "public"."marcaje" FROM "postgres";

GRANT DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE ON TABLE "public"."marcaje" TO "postgres";

GRANT DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE ON TABLE "public"."marcaje" TO "service_role";

GRANT DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE ON TABLE "public"."notificacion" TO "anon", "authenticated";

REVOKE ALL ON TABLE "public"."notificacion" FROM "postgres";

GRANT DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE ON TABLE "public"."notificacion" TO "postgres";

GRANT DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE ON TABLE "public"."notificacion" TO "service_role";

GRANT DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE ON TABLE "public"."organizacion" TO "anon", "authenticated";

REVOKE ALL ON TABLE "public"."organizacion" FROM "postgres";

GRANT DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE ON TABLE "public"."organizacion" TO "postgres";

GRANT DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE ON TABLE "public"."organizacion" TO "service_role";

GRANT DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE ON TABLE "public"."saldo_vacaciones" TO "anon", "authenticated";

REVOKE ALL ON TABLE "public"."saldo_vacaciones" FROM "postgres";

GRANT DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE ON TABLE "public"."saldo_vacaciones" TO "postgres";

GRANT DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE ON TABLE "public"."saldo_vacaciones" TO "service_role";

GRANT DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE ON TABLE "public"."solicitud" TO "anon", "authenticated";

REVOKE ALL ON TABLE "public"."solicitud" FROM "postgres";

GRANT DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE ON TABLE "public"."solicitud" TO "postgres";

GRANT DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE ON TABLE "public"."solicitud" TO "service_role";

GRANT DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE ON TABLE "public"."tipo_permiso" TO "anon", "authenticated";

REVOKE ALL ON TABLE "public"."tipo_permiso" FROM "postgres";

GRANT DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE ON TABLE "public"."tipo_permiso" TO "postgres";

GRANT DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE ON TABLE "public"."tipo_permiso" TO "service_role";

GRANT DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE ON TABLE "public"."token_cuenta" TO "anon", "authenticated";

REVOKE ALL ON TABLE "public"."token_cuenta" FROM "postgres";

GRANT DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE ON TABLE "public"."token_cuenta" TO "postgres";

GRANT DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE ON TABLE "public"."token_cuenta" TO "service_role";

GRANT DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE ON TABLE "public"."ubicacion_trabajo" TO "anon", "authenticated";

REVOKE ALL ON TABLE "public"."ubicacion_trabajo" FROM "postgres";

GRANT DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE ON TABLE "public"."ubicacion_trabajo" TO "postgres";

GRANT DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE ON TABLE "public"."ubicacion_trabajo" TO "service_role";

GRANT DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE ON TABLE "public"."usuario" TO "anon", "authenticated";

REVOKE ALL ON TABLE "public"."usuario" FROM "postgres";

GRANT DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE ON TABLE "public"."usuario" TO "postgres";

GRANT DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE ON TABLE "public"."usuario" TO "service_role";

