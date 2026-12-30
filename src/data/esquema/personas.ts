import { comunes } from './comunes';

/** Personas, cuentas, vínculos con acompañantes, invitaciones y consentimientos. Parte de ESQUEMA_V1; no editar una versión ya integrada a main. */
export const SQL_PERSONAS = `-- ============ Personas y acceso ============

CREATE TABLE IF NOT EXISTS usuario (
  id        TEXT PRIMARY KEY,
  auth_id   TEXT UNIQUE,             -- cuenta de inicio de sesión (Supabase Auth)
  nombre    TEXT NOT NULL,
  correo    TEXT,
  telefono  TEXT,${comunes}
);

CREATE TABLE IF NOT EXISTS paciente (
  id                TEXT PRIMARY KEY,
  usuario_id        TEXT REFERENCES usuario(id),   -- opcional: el paciente puede no tener cuenta
  nombre_preferido  TEXT NOT NULL,                 -- dato de identidad; nunca se exporta
  anio_nacimiento   INTEGER,
  sexo              TEXT,
  estado_codigo     TEXT REFERENCES estado(codigo),
  anio_diagnostico  INTEGER,${comunes}
);

CREATE TABLE IF NOT EXISTS vinculo_acompanante (
  id                TEXT PRIMARY KEY,
  paciente_id       TEXT NOT NULL REFERENCES paciente(id),
  usuario_id        TEXT NOT NULL REFERENCES usuario(id),
  parentesco_codigo TEXT REFERENCES parentesco(codigo),
  permiso_codigo    TEXT NOT NULL REFERENCES permiso(codigo),
  estado_vinculo    TEXT NOT NULL CHECK (estado_vinculo IN ('pendiente', 'activo', 'retirado')),
  revocado_en       TEXT,${comunes}
);

CREATE TABLE IF NOT EXISTS invitacion (
  id             TEXT PRIMARY KEY,
  paciente_id    TEXT NOT NULL REFERENCES paciente(id),
  codigo_hash    TEXT NOT NULL,
  permiso_codigo TEXT NOT NULL REFERENCES permiso(codigo),
  expira_en      TEXT NOT NULL,
  usado_en       TEXT,
  usado_por      TEXT REFERENCES usuario(id),${comunes}
);

CREATE TABLE IF NOT EXISTS documento_legal (
  id                         TEXT PRIMARY KEY,
  tipo_consentimiento_codigo TEXT NOT NULL REFERENCES tipo_consentimiento(codigo),
  version                    TEXT NOT NULL,
  vigente_desde              TEXT NOT NULL,
  resumen                    TEXT,${comunes},
  UNIQUE (tipo_consentimiento_codigo, version)
);

CREATE TABLE IF NOT EXISTS consentimiento (
  id                         TEXT PRIMARY KEY,
  usuario_id                 TEXT NOT NULL REFERENCES usuario(id),
  paciente_id                TEXT REFERENCES paciente(id),
  tipo_consentimiento_codigo TEXT NOT NULL REFERENCES tipo_consentimiento(codigo),
  documento_legal_id         TEXT NOT NULL REFERENCES documento_legal(id),
  otorgado                   INTEGER NOT NULL CHECK (otorgado IN (0, 1)),
  registrado_en              TEXT NOT NULL,${comunes}
);`;
