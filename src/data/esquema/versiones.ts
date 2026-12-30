import { catalogo, comunes } from './comunes';

/**
 * Versión 3: estado off (spec 009).
 *  - registro_estado: cada cambio de estado (off / on) es una fila nueva; deshacer = eliminado_en.
 *  - aviso_acompanante: aviso que recibe un acompañante cuando se registra un off.
 *  - vinculo_acompanante.avisar_off: el paciente elige a quién avisar.
 * Se aplica también a las bases que ya existían (ver prepararBase).
 */
export const ESQUEMA_V3 = `
${catalogo('estado_motor')}

ALTER TABLE vinculo_acompanante ADD COLUMN avisar_off INTEGER NOT NULL DEFAULT 0;

CREATE TABLE IF NOT EXISTS registro_estado (
  id                  TEXT PRIMARY KEY,
  paciente_id         TEXT NOT NULL REFERENCES paciente(id),
  estado_motor_codigo TEXT NOT NULL REFERENCES estado_motor(codigo),
  ocurrido_en         TEXT NOT NULL,                -- 'YYYY-MM-DDTHH:MM'
  registrado_por      TEXT NOT NULL REFERENCES usuario(id),
  fuente              TEXT NOT NULL CHECK (fuente IN ('paciente', 'observado')),${comunes}
);

CREATE TABLE IF NOT EXISTS aviso_acompanante (
  id                 TEXT PRIMARY KEY,
  paciente_id        TEXT NOT NULL REFERENCES paciente(id),
  usuario_id         TEXT NOT NULL REFERENCES usuario(id),   -- quien recibe el aviso
  registro_estado_id TEXT NOT NULL REFERENCES registro_estado(id),
  enviado_en         TEXT NOT NULL,
  visto_en           TEXT,${comunes}
);

CREATE INDEX IF NOT EXISTS ix_estado_paciente ON registro_estado (paciente_id, ocurrido_en);
CREATE INDEX IF NOT EXISTS ix_aviso_usuario ON aviso_acompanante (usuario_id, visto_en);
`;
