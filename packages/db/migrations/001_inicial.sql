-- Cobros Express: esquema inicial multiempresa
-- Montos en pesos colombianos como enteros (bigint). Fechas con zona horaria.
-- Toda tabla de negocio lleva empresa_id y Row Level Security.

CREATE EXTENSION IF NOT EXISTS postgis;

-- Empresa del SaaS. La configuración personalizable va en "config" (JSONB):
-- etiquetas, resultados de visita, regla de asignación, horario, recibo, etc.
CREATE TABLE empresa (
  id            uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  nombre        text NOT NULL,
  nit           text,
  slug          text NOT NULL UNIQUE,
  zona_horaria  text NOT NULL DEFAULT 'America/Bogota',
  config        jsonb NOT NULL DEFAULT '{}'::jsonb,
  activa        boolean NOT NULL DEFAULT true,
  creado_en     timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE zona (
  id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  empresa_id  uuid NOT NULL REFERENCES empresa(id),
  nombre      text NOT NULL,
  poligono    geography(Polygon, 4326),
  creado_en   timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE usuario (
  id                 uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  empresa_id         uuid NOT NULL REFERENCES empresa(id),
  nombre             text NOT NULL,
  email              text NOT NULL,
  telefono           text,
  rol                text NOT NULL CHECK (rol IN ('admin', 'supervisor', 'cobrador')),
  clave_hash         text,
  prefijo_recibo     text,            -- ej. "C07"
  ultimo_recibo      integer NOT NULL DEFAULT 0,
  dispositivo_id     text,            -- teléfono autorizado (cobradores)
  activo             boolean NOT NULL DEFAULT true,
  creado_en          timestamptz NOT NULL DEFAULT now(),
  UNIQUE (empresa_id, email)
);

CREATE TABLE usuario_zona (
  empresa_id  uuid NOT NULL REFERENCES empresa(id),
  usuario_id  uuid NOT NULL REFERENCES usuario(id),
  zona_id     uuid NOT NULL REFERENCES zona(id),
  PRIMARY KEY (usuario_id, zona_id)
);

CREATE TABLE cliente (
  id                   uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  empresa_id           uuid NOT NULL REFERENCES empresa(id),
  tipo_documento       text NOT NULL DEFAULT 'CC',
  numero_documento     text NOT NULL,
  nombres              text NOT NULL,
  apellidos            text NOT NULL,
  telefono             text,
  telefono_alterno     text,
  direccion            text NOT NULL,
  barrio               text,
  ciudad               text NOT NULL,
  ubicacion            geography(Point, 4326),
  referencia_ubicacion text,
  foto_fachada_url     text,
  referencia_nombre    text,
  referencia_telefono  text,
  zona_id              uuid REFERENCES zona(id),
  notas                text,
  campos_extra         jsonb NOT NULL DEFAULT '{}'::jsonb,
  creado_en            timestamptz NOT NULL DEFAULT now(),
  UNIQUE (empresa_id, tipo_documento, numero_documento)
);
CREATE INDEX cliente_ubicacion_idx ON cliente USING gist (ubicacion);

-- Lo que se cobra: una venta a crédito, un préstamo u otra obligación.
-- El futuro módulo de créditos creará cuentas por esta misma tabla (origen = 'api').
CREATE TABLE cuenta_por_cobrar (
  id                    uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  empresa_id            uuid NOT NULL REFERENCES empresa(id),
  numero                text NOT NULL,
  cliente_id            uuid NOT NULL REFERENCES cliente(id),
  tipo                  text NOT NULL DEFAULT 'venta' CHECK (tipo IN ('venta', 'prestamo', 'otro')),
  descripcion           text NOT NULL,            -- ej. "Nevera Haceb 250 L"
  valor_total           bigint NOT NULL CHECK (valor_total > 0),
  cuota_inicial         bigint NOT NULL DEFAULT 0,
  valor_cuota           bigint NOT NULL CHECK (valor_cuota > 0),
  frecuencia            text NOT NULL CHECK (frecuencia IN ('diaria', 'semanal', 'quincenal', 'mensual')),
  numero_cuotas         integer NOT NULL CHECK (numero_cuotas > 0),
  fecha_primera_cuota   date NOT NULL,
  cobrador_id           uuid REFERENCES usuario(id),   -- cobrador de cartera
  zona_id               uuid REFERENCES zona(id),
  estado                text NOT NULL DEFAULT 'activa' CHECK (estado IN ('activa', 'en_mora', 'pagada', 'castigada', 'anulada')),
  origen                text NOT NULL DEFAULT 'manual' CHECK (origen IN ('manual', 'excel', 'api')),
  id_externo            text,
  campos_extra          jsonb NOT NULL DEFAULT '{}'::jsonb,
  creado_en             timestamptz NOT NULL DEFAULT now(),
  UNIQUE (empresa_id, numero)
);

CREATE TABLE cuota (
  id                 uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  empresa_id         uuid NOT NULL REFERENCES empresa(id),
  cuenta_id          uuid NOT NULL REFERENCES cuenta_por_cobrar(id),
  numero             integer NOT NULL,
  fecha_vencimiento  date NOT NULL,
  valor              bigint NOT NULL CHECK (valor > 0),
  valor_pagado       bigint NOT NULL DEFAULT 0,
  estado             text NOT NULL DEFAULT 'pendiente' CHECK (estado IN ('pendiente', 'parcial', 'pagada', 'vencida')),
  UNIQUE (cuenta_id, numero)
);
CREATE INDEX cuota_vence_idx ON cuota (empresa_id, fecha_vencimiento) WHERE estado <> 'pagada';

CREATE TABLE ruta (
  id                  uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  empresa_id          uuid NOT NULL REFERENCES empresa(id),
  fecha               date NOT NULL,
  cobrador_id         uuid NOT NULL REFERENCES usuario(id),
  estado              text NOT NULL DEFAULT 'borrador' CHECK (estado IN ('borrador', 'publicada', 'en_curso', 'cerrada')),
  distancia_m         integer,
  duracion_s          integer,
  creado_en           timestamptz NOT NULL DEFAULT now(),
  UNIQUE (cobrador_id, fecha)
);

CREATE TABLE tarea_cobro (
  id                uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  empresa_id        uuid NOT NULL REFERENCES empresa(id),
  fecha             date NOT NULL,
  tipo              text NOT NULL CHECK (tipo IN ('cuota', 'extraordinaria', 'visita', 'promesa')),
  cliente_id        uuid NOT NULL REFERENCES cliente(id),
  cuenta_id         uuid REFERENCES cuenta_por_cobrar(id),
  cobrador_id       uuid REFERENCES usuario(id),     -- null = sin asignar
  ruta_id           uuid REFERENCES ruta(id),
  orden             integer,
  hora_desde        time,
  hora_hasta        time,
  prioridad         integer NOT NULL DEFAULT 0,
  valor_esperado    bigint,
  estado            text NOT NULL DEFAULT 'pendiente' CHECK (estado IN ('pendiente', 'en_camino', 'cobrado', 'abono', 'no_pago', 'promesa', 'cancelada')),
  nota              text,
  creado_por        uuid REFERENCES usuario(id),
  creado_en         timestamptz NOT NULL DEFAULT now(),
  actualizado_en    timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX tarea_dia_idx ON tarea_cobro (empresa_id, fecha, cobrador_id);

CREATE TABLE visita (
  id               uuid PRIMARY KEY,                 -- generado en el teléfono
  empresa_id       uuid NOT NULL REFERENCES empresa(id),
  tarea_id         uuid NOT NULL REFERENCES tarea_cobro(id),
  cobrador_id      uuid NOT NULL REFERENCES usuario(id),
  registrada_en    timestamptz NOT NULL,
  ubicacion        geography(Point, 4326),
  resultado        text NOT NULL,                    -- catálogo configurable por empresa
  nota             text,
  foto_url         text,
  promesa_fecha    date,
  promesa_valor    bigint,
  sincronizada_en  timestamptz NOT NULL DEFAULT now()
);

-- Un pago nunca se edita: se anula. El id lo genera el teléfono (evita duplicados al reenviar).
CREATE TABLE pago (
  id               uuid PRIMARY KEY,
  empresa_id       uuid NOT NULL REFERENCES empresa(id),
  cuenta_id        uuid NOT NULL REFERENCES cuenta_por_cobrar(id),
  visita_id        uuid REFERENCES visita(id),
  cobrador_id      uuid NOT NULL REFERENCES usuario(id),
  valor            bigint NOT NULL CHECK (valor > 0),
  medio            text NOT NULL DEFAULT 'efectivo',
  numero_recibo    text NOT NULL,
  recibido_en      timestamptz NOT NULL,
  ubicacion        geography(Point, 4326),
  evidencia_url    text,
  estado           text NOT NULL DEFAULT 'valido' CHECK (estado IN ('valido', 'anulado')),
  anulado_por      uuid REFERENCES usuario(id),
  motivo_anulacion text,
  cierre_id        uuid,
  sincronizado_en  timestamptz NOT NULL DEFAULT now(),
  UNIQUE (empresa_id, numero_recibo)
);

-- Cómo se repartió cada pago entre cuotas (vencida más antigua primero).
CREATE TABLE pago_aplicacion (
  empresa_id  uuid NOT NULL REFERENCES empresa(id),
  pago_id     uuid NOT NULL REFERENCES pago(id),
  cuota_id    uuid NOT NULL REFERENCES cuota(id),
  valor       bigint NOT NULL CHECK (valor > 0),
  PRIMARY KEY (pago_id, cuota_id)
);

CREATE TABLE cierre_caja (
  id                uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  empresa_id        uuid NOT NULL REFERENCES empresa(id),
  cobrador_id       uuid NOT NULL REFERENCES usuario(id),
  fecha             date NOT NULL,
  total_esperado    bigint NOT NULL,
  total_entregado   bigint NOT NULL,
  diferencia        bigint GENERATED ALWAYS AS (total_entregado - total_esperado) STORED,
  recibido_por      uuid NOT NULL REFERENCES usuario(id),
  nota              text,
  creado_en         timestamptz NOT NULL DEFAULT now(),
  UNIQUE (cobrador_id, fecha)
);
ALTER TABLE pago ADD CONSTRAINT pago_cierre_fk FOREIGN KEY (cierre_id) REFERENCES cierre_caja(id);

CREATE TABLE ausencia (
  id           uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  empresa_id   uuid NOT NULL REFERENCES empresa(id),
  cobrador_id  uuid NOT NULL REFERENCES usuario(id),
  desde        date NOT NULL,
  hasta        date NOT NULL,
  motivo       text,
  CHECK (hasta >= desde)
);

CREATE TABLE asignacion_historial (
  id                 bigserial PRIMARY KEY,
  empresa_id         uuid NOT NULL REFERENCES empresa(id),
  tarea_id           uuid NOT NULL REFERENCES tarea_cobro(id),
  cobrador_anterior  uuid REFERENCES usuario(id),
  cobrador_nuevo     uuid REFERENCES usuario(id),
  motivo             text,
  hecho_por          uuid REFERENCES usuario(id),
  hecho_en           timestamptz NOT NULL DEFAULT now()
);

-- Alto volumen: más adelante se particiona por día.
CREATE TABLE posicion (
  id            bigserial PRIMARY KEY,
  empresa_id    uuid NOT NULL REFERENCES empresa(id),
  cobrador_id   uuid NOT NULL REFERENCES usuario(id),
  registrada_en timestamptz NOT NULL,
  ubicacion     geography(Point, 4326) NOT NULL,
  precision_m   real,
  bateria       smallint
);
CREATE INDEX posicion_cobrador_idx ON posicion (cobrador_id, registrada_en DESC);

CREATE TABLE auditoria (
  id          bigserial PRIMARY KEY,
  empresa_id  uuid NOT NULL REFERENCES empresa(id),
  usuario_id  uuid REFERENCES usuario(id),
  accion      text NOT NULL,
  entidad     text NOT NULL,
  entidad_id  text NOT NULL,
  antes       jsonb,
  despues     jsonb,
  hecho_en    timestamptz NOT NULL DEFAULT now()
);

-- Row Level Security: la API fija app.empresa_id en cada transacción
-- y Postgres solo deja ver y escribir filas de esa empresa.
DO $$
DECLARE t text;
BEGIN
  FOREACH t IN ARRAY ARRAY['zona','usuario','usuario_zona','cliente','cuenta_por_cobrar','cuota','ruta',
    'tarea_cobro','visita','pago','pago_aplicacion','cierre_caja','ausencia','asignacion_historial',
    'posicion','auditoria']
  LOOP
    EXECUTE format('ALTER TABLE %I ENABLE ROW LEVEL SECURITY', t);
    EXECUTE format($p$CREATE POLICY aislamiento_empresa ON %I
      USING (empresa_id = current_setting('app.empresa_id', true)::uuid)
      WITH CHECK (empresa_id = current_setting('app.empresa_id', true)::uuid)$p$, t);
  END LOOP;
END $$;

ALTER TABLE empresa ENABLE ROW LEVEL SECURITY;
CREATE POLICY empresa_propia ON empresa
  USING (id = current_setting('app.empresa_id', true)::uuid);

-- Login: antes de saber la empresa hay que encontrar al usuario.
-- Esta función salta RLS de forma controlada y solo devuelve lo necesario.
CREATE FUNCTION buscar_usuario_login(p_empresa_slug text, p_email text)
RETURNS TABLE (id uuid, empresa_id uuid, nombre text, rol text, clave_hash text)
LANGUAGE sql SECURITY DEFINER SET search_path = public AS $$
  SELECT u.id, u.empresa_id, u.nombre, u.rol, u.clave_hash
  FROM usuario u JOIN empresa e ON e.id = u.empresa_id
  WHERE e.slug = p_empresa_slug AND lower(u.email) = lower(p_email) AND u.activo AND e.activa;
$$;
