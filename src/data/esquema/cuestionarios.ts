import { comunes } from './comunes';

/** Cuestionarios como datos: instrumento → pregunta → opcion_respuesta; aplicacion → respuesta. Parte de ESQUEMA_V1; no editar una versión ya integrada a main. */
export const SQL_CUESTIONARIOS = `-- ============ Cuestionarios (los definen los especialistas) ============

CREATE TABLE IF NOT EXISTS instrumento (
  id                      TEXT PRIMARY KEY,
  codigo                  TEXT NOT NULL,
  nombre                  TEXT NOT NULL,
  version                 INTEGER NOT NULL,
  tipo_instrumento_codigo TEXT NOT NULL REFERENCES tipo_instrumento(codigo),
  frecuencia              TEXT,
  quien_responde          TEXT,
  licencia                TEXT,
  provisional             INTEGER NOT NULL DEFAULT 0,
  activo                  INTEGER NOT NULL DEFAULT 1,${comunes},
  UNIQUE (codigo, version)
);

CREATE TABLE IF NOT EXISTS pregunta (
  id                    TEXT PRIMARY KEY,
  instrumento_id        TEXT NOT NULL REFERENCES instrumento(id),
  orden                 INTEGER NOT NULL,
  texto                 TEXT NOT NULL,
  tipo_respuesta_codigo TEXT NOT NULL REFERENCES tipo_respuesta(codigo),
  minimo                REAL,
  maximo                REAL,
  etiqueta_minimo       TEXT,
  etiqueta_maximo       TEXT,
  obligatoria           INTEGER NOT NULL DEFAULT 1,${comunes}
);

CREATE TABLE IF NOT EXISTS opcion_respuesta (
  id          TEXT PRIMARY KEY,
  pregunta_id TEXT NOT NULL REFERENCES pregunta(id),
  orden       INTEGER NOT NULL,
  etiqueta    TEXT NOT NULL,
  valor       REAL,${comunes}
);

CREATE TABLE IF NOT EXISTS aplicacion (
  id             TEXT PRIMARY KEY,
  instrumento_id TEXT NOT NULL REFERENCES instrumento(id),
  paciente_id    TEXT NOT NULL REFERENCES paciente(id),
  registrado_por TEXT NOT NULL REFERENCES usuario(id),
  fuente         TEXT NOT NULL CHECK (fuente IN ('paciente', 'observado')),
  completado_en  TEXT NOT NULL,
  puntaje        REAL,${comunes}
);

CREATE TABLE IF NOT EXISTS respuesta (
  id             TEXT PRIMARY KEY,
  paciente_id    TEXT NOT NULL REFERENCES paciente(id),
  aplicacion_id  TEXT NOT NULL REFERENCES aplicacion(id),
  pregunta_id    TEXT NOT NULL REFERENCES pregunta(id),
  opcion_id      TEXT REFERENCES opcion_respuesta(id),
  valor_numerico REAL,
  valor_texto    TEXT,${comunes}
);`;
