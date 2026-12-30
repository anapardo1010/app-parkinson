

CREATE TABLE IF NOT EXISTS estado_motor (
  codigo   TEXT PRIMARY KEY,
  etiqueta TEXT NOT NULL,
  orden    INTEGER NOT NULL DEFAULT 0,
  activo   INTEGER NOT NULL DEFAULT 1
);

ALTER TABLE vinculo_acompanante ADD COLUMN avisar_off INTEGER NOT NULL DEFAULT 0;

CREATE TABLE IF NOT EXISTS registro_estado (
  id                  TEXT PRIMARY KEY,
  paciente_id         TEXT NOT NULL REFERENCES paciente(id),
  estado_motor_codigo TEXT NOT NULL REFERENCES estado_motor(codigo),
  ocurrido_en         TEXT NOT NULL,                -- 'YYYY-MM-DDTHH:MM'
  registrado_por      TEXT NOT NULL REFERENCES usuario(id),
  fuente              TEXT NOT NULL CHECK (fuente IN ('paciente', 'observado')),
  creado_en      TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%S', 'now', 'localtime')),
  actualizado_en TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%S', 'now', 'localtime')),
  eliminado_en   TEXT
);

CREATE TABLE IF NOT EXISTS aviso_acompanante (
  id                 TEXT PRIMARY KEY,
  paciente_id        TEXT NOT NULL REFERENCES paciente(id),
  usuario_id         TEXT NOT NULL REFERENCES usuario(id),   -- quien recibe el aviso
  registro_estado_id TEXT NOT NULL REFERENCES registro_estado(id),
  enviado_en         TEXT NOT NULL,
  visto_en           TEXT,
  creado_en      TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%S', 'now', 'localtime')),
  actualizado_en TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%S', 'now', 'localtime')),
  eliminado_en   TEXT
);

CREATE INDEX IF NOT EXISTS ix_estado_paciente ON registro_estado (paciente_id, ocurrido_en);
CREATE INDEX IF NOT EXISTS ix_aviso_usuario ON aviso_acompanante (usuario_id, visto_en);
