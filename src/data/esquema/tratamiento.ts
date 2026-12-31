import { comunes } from './comunes';

/** Medicamentos, prescripciones, horarios, dosis, registros de toma y citas. Parte de ESQUEMA_V1; no editar una versión ya integrada a main. */
export const SQL_TRATAMIENTO = `-- ============ Tratamiento y adherencia ============

CREATE TABLE IF NOT EXISTS medicamento (
  id               TEXT PRIMARY KEY,
  nombre_generico  TEXT NOT NULL,
  nombre_comercial TEXT,
  presentacion     TEXT,${comunes}
);

CREATE TABLE IF NOT EXISTS prescripcion (
  id             TEXT PRIMARY KEY,
  paciente_id    TEXT NOT NULL REFERENCES paciente(id),
  medicamento_id TEXT NOT NULL REFERENCES medicamento(id),
  dosis_cantidad REAL NOT NULL,
  unidad_codigo  TEXT NOT NULL REFERENCES unidad_dosis(codigo),
  indicaciones   TEXT,
  fecha_inicio   TEXT NOT NULL,
  fecha_fin      TEXT,
  registrado_por TEXT REFERENCES usuario(id),${comunes}
);

CREATE TABLE IF NOT EXISTS horario_toma (
  id              TEXT PRIMARY KEY,
  paciente_id     TEXT NOT NULL REFERENCES paciente(id),
  prescripcion_id TEXT NOT NULL REFERENCES prescripcion(id),
  hora            TEXT NOT NULL,                      -- 'HH:MM'
  dias_semana     TEXT NOT NULL DEFAULT '0123456',    -- 0 = domingo${comunes}
);

CREATE TABLE IF NOT EXISTS dosis_programada (
  id                    TEXT PRIMARY KEY,
  paciente_id           TEXT NOT NULL REFERENCES paciente(id),
  horario_toma_id       TEXT NOT NULL REFERENCES horario_toma(id),
  fecha_hora_programada TEXT NOT NULL,                -- 'YYYY-MM-DDTHH:MM'${comunes},
  UNIQUE (horario_toma_id, fecha_hora_programada)
);

CREATE TABLE IF NOT EXISTS registro_toma (
  id                    TEXT PRIMARY KEY,
  paciente_id           TEXT NOT NULL REFERENCES paciente(id),
  dosis_programada_id   TEXT NOT NULL REFERENCES dosis_programada(id),
  estado_toma_codigo    TEXT NOT NULL REFERENCES estado_toma(codigo),
  hora_real             TEXT,
  motivo_omision_codigo TEXT REFERENCES motivo_omision(codigo),
  registrado_por        TEXT NOT NULL REFERENCES usuario(id),
  fuente                TEXT NOT NULL CHECK (fuente IN ('paciente', 'observado')),${comunes}
);

CREATE TABLE IF NOT EXISTS cita (
  id                   TEXT PRIMARY KEY,
  paciente_id          TEXT NOT NULL REFERENCES paciente(id),
  especialidad_codigo  TEXT REFERENCES especialidad(codigo),
  medico               TEXT,
  lugar                TEXT,
  fecha_hora           TEXT NOT NULL,
  recordatorio_minutos INTEGER,
  notas                TEXT,
  registrado_por       TEXT REFERENCES usuario(id),${comunes}
);`;
