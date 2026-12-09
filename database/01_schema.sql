-- 01_schema.sql : estructura de ServiGest Ecuador (PostgreSQL)
CREATE EXTENSION IF NOT EXISTS pgcrypto;

DROP TABLE IF EXISTS notificaciones, historial_estados, asignaciones, adjuntos,
  solicitudes, tecnico_especialidades, tecnicos, sedes, clientes,
  tokens_recuperacion, usuarios, roles, categorias_servicio, especialidades,
  prioridades, estados, parametros_operativos CASCADE;
DROP FUNCTION IF EXISTS bloquear_modificacion_historial() CASCADE;

CREATE TABLE roles (
  id          SMALLSERIAL PRIMARY KEY,
  nombre      VARCHAR(30)  NOT NULL UNIQUE,
  descripcion VARCHAR(150)
);

CREATE TABLE usuarios (
  id             SERIAL PRIMARY KEY,
  rol_id         SMALLINT     NOT NULL REFERENCES roles(id),
  nombre         VARCHAR(80)  NOT NULL,
  apellido       VARCHAR(80)  NOT NULL,
  email          VARCHAR(120) NOT NULL UNIQUE,
  password_hash  VARCHAR(255) NOT NULL,
  activo         BOOLEAN      NOT NULL DEFAULT TRUE,
  email_verificado BOOLEAN    NOT NULL DEFAULT TRUE, -- FALSE en el autorregistro hasta confirmar el correo
  creado_en      TIMESTAMPTZ  NOT NULL DEFAULT NOW(),
  actualizado_en TIMESTAMPTZ  NOT NULL DEFAULT NOW()
);
CREATE INDEX idx_usuarios_rol ON usuarios(rol_id);

CREATE TABLE tokens_recuperacion (
  id         SERIAL PRIMARY KEY,
  usuario_id INTEGER      NOT NULL REFERENCES usuarios(id) ON DELETE CASCADE,
  tipo       VARCHAR(20)  NOT NULL DEFAULT 'recuperacion'
             CHECK (tipo IN ('recuperacion', 'verificacion')),
  token_hash VARCHAR(255) NOT NULL UNIQUE,  -- SHA-256 del token enviado por correo; el token no se guarda
  expira_en  TIMESTAMPTZ  NOT NULL,
  usado      BOOLEAN      NOT NULL DEFAULT FALSE,
  creado_en  TIMESTAMPTZ  NOT NULL DEFAULT NOW()
);
CREATE INDEX idx_tokens_usuario ON tokens_recuperacion(usuario_id);

CREATE TABLE especialidades (
  id          SERIAL PRIMARY KEY,
  nombre      VARCHAR(80) NOT NULL UNIQUE,
  descripcion VARCHAR(200),
  activo      BOOLEAN NOT NULL DEFAULT TRUE
);

CREATE TABLE categorias_servicio (
  id              SERIAL PRIMARY KEY,
  nombre          VARCHAR(100) NOT NULL UNIQUE,
  descripcion     VARCHAR(200),
  especialidad_id INTEGER NOT NULL REFERENCES especialidades(id),
  activo          BOOLEAN NOT NULL DEFAULT TRUE
);
CREATE INDEX idx_categorias_especialidad ON categorias_servicio(especialidad_id);

CREATE TABLE prioridades (
  id           SMALLSERIAL PRIMARY KEY,
  nombre       VARCHAR(30) NOT NULL UNIQUE,
  plazo_horas  INTEGER NOT NULL CHECK (plazo_horas > 0),
  orden        SMALLINT NOT NULL UNIQUE
);

CREATE TABLE estados (
  id          SMALLSERIAL PRIMARY KEY,
  nombre      VARCHAR(40) NOT NULL UNIQUE,
  descripcion VARCHAR(150),
  es_final    BOOLEAN NOT NULL DEFAULT FALSE
);

CREATE TABLE parametros_operativos (
  id          SERIAL PRIMARY KEY,
  clave       VARCHAR(60)  NOT NULL UNIQUE,
  valor       VARCHAR(120) NOT NULL,
  descripcion VARCHAR(200)
);

CREATE TABLE clientes (
  id           SERIAL PRIMARY KEY,
  usuario_id   INTEGER      NOT NULL UNIQUE REFERENCES usuarios(id),
  razon_social VARCHAR(150) NOT NULL,
  ruc          VARCHAR(13)  NOT NULL UNIQUE CHECK (ruc ~ '^[0-9]{13}$'),
  telefono     VARCHAR(20),
  direccion    VARCHAR(200),
  activo       BOOLEAN NOT NULL DEFAULT TRUE,
  creado_en    TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE sedes (
  id         SERIAL PRIMARY KEY,
  cliente_id INTEGER      NOT NULL REFERENCES clientes(id),
  nombre     VARCHAR(100) NOT NULL,
  direccion  VARCHAR(200) NOT NULL,
  ciudad     VARCHAR(60)  NOT NULL DEFAULT 'Guayaquil',
  activo     BOOLEAN NOT NULL DEFAULT TRUE,
  UNIQUE (cliente_id, nombre)
);

CREATE TABLE tecnicos (
  id            SERIAL PRIMARY KEY,
  usuario_id    INTEGER     NOT NULL UNIQUE REFERENCES usuarios(id),
  cedula        VARCHAR(10) NOT NULL UNIQUE CHECK (cedula ~ '^[0-9]{10}$'),
  telefono      VARCHAR(20),
  disponible    BOOLEAN  NOT NULL DEFAULT TRUE,
  carga_maxima  SMALLINT NOT NULL DEFAULT 5 CHECK (carga_maxima > 0),
  activo        BOOLEAN  NOT NULL DEFAULT TRUE
);

CREATE TABLE tecnico_especialidades (
  tecnico_id      INTEGER NOT NULL REFERENCES tecnicos(id) ON DELETE CASCADE,
  especialidad_id INTEGER NOT NULL REFERENCES especialidades(id),
  PRIMARY KEY (tecnico_id, especialidad_id)
);

CREATE TABLE solicitudes (
  id               SERIAL PRIMARY KEY,
  codigo           VARCHAR(20) NOT NULL UNIQUE,
  cliente_id       INTEGER  NOT NULL REFERENCES clientes(id),
  sede_id          INTEGER  NOT NULL REFERENCES sedes(id),
  categoria_id     INTEGER  NOT NULL REFERENCES categorias_servicio(id),
  prioridad_id     SMALLINT NOT NULL REFERENCES prioridades(id),
  estado_id        SMALLINT NOT NULL REFERENCES estados(id),
  creado_por       INTEGER  NOT NULL REFERENCES usuarios(id),
  descripcion      TEXT     NOT NULL,
  equipo_afectado  VARCHAR(150),
  fecha_registro   TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  fecha_limite     TIMESTAMPTZ NOT NULL,
  fecha_resolucion TIMESTAMPTZ,
  fecha_cierre     TIMESTAMPTZ,
  resolucion       TEXT,
  CHECK (fecha_limite > fecha_registro),
  -- Regla de negocio 1: no cerrar sin resolución documentada
  CHECK (fecha_cierre IS NULL OR (resolucion IS NOT NULL AND length(trim(resolucion)) > 0))
);
CREATE INDEX idx_solicitudes_cliente   ON solicitudes(cliente_id);
CREATE INDEX idx_solicitudes_estado    ON solicitudes(estado_id);
CREATE INDEX idx_solicitudes_prioridad ON solicitudes(prioridad_id);
CREATE INDEX idx_solicitudes_categoria ON solicitudes(categoria_id);
CREATE INDEX idx_solicitudes_limite    ON solicitudes(fecha_limite);

CREATE TABLE adjuntos (
  id             SERIAL PRIMARY KEY,
  solicitud_id   INTEGER      NOT NULL REFERENCES solicitudes(id) ON DELETE CASCADE,
  nombre_archivo VARCHAR(200) NOT NULL,
  ruta_archivo   VARCHAR(300) NOT NULL,
  tipo_mime      VARCHAR(80),
  tamano_bytes   INTEGER CHECK (tamano_bytes >= 0),
  subido_por     INTEGER NOT NULL REFERENCES usuarios(id),
  subido_en      TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX idx_adjuntos_solicitud ON adjuntos(solicitud_id);

CREATE TABLE asignaciones (
  id               SERIAL PRIMARY KEY,
  solicitud_id     INTEGER NOT NULL REFERENCES solicitudes(id),
  tecnico_id       INTEGER NOT NULL REFERENCES tecnicos(id),
  asignado_por     INTEGER NOT NULL REFERENCES usuarios(id),
  motivo           VARCHAR(250) NOT NULL,
  activa           BOOLEAN NOT NULL DEFAULT TRUE,
  fecha_asignacion TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX idx_asignaciones_tecnico ON asignaciones(tecnico_id) WHERE activa;
-- Una solicitud solo puede tener una asignación activa
CREATE UNIQUE INDEX ux_asignacion_activa ON asignaciones(solicitud_id) WHERE activa;

CREATE TABLE historial_estados (
  id                 SERIAL PRIMARY KEY,
  solicitud_id       INTEGER  NOT NULL REFERENCES solicitudes(id) ON DELETE RESTRICT,
  estado_anterior_id SMALLINT REFERENCES estados(id),
  estado_nuevo_id    SMALLINT NOT NULL REFERENCES estados(id),
  usuario_id         INTEGER  NOT NULL REFERENCES usuarios(id),
  comentario         VARCHAR(300),
  fecha              TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX idx_historial_solicitud ON historial_estados(solicitud_id, fecha);

-- El historial es inalterable: no se permite UPDATE ni DELETE
CREATE FUNCTION bloquear_modificacion_historial() RETURNS trigger AS $$
BEGIN
  RAISE EXCEPTION 'El historial de estados es inalterable';
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER trg_historial_inalterable
BEFORE UPDATE OR DELETE ON historial_estados
FOR EACH ROW EXECUTE FUNCTION bloquear_modificacion_historial();

CREATE TABLE notificaciones (
  id           SERIAL PRIMARY KEY,
  usuario_id   INTEGER     NOT NULL REFERENCES usuarios(id) ON DELETE CASCADE,
  solicitud_id INTEGER     REFERENCES solicitudes(id),
  tipo         VARCHAR(40) NOT NULL,
  mensaje      VARCHAR(300) NOT NULL,
  leida        BOOLEAN NOT NULL DEFAULT FALSE,
  creado_en    TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX idx_notificaciones_usuario ON notificaciones(usuario_id, leida);