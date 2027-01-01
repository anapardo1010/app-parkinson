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

/**
 * Versión 7: sincronización (spec 005c). Solo existen en el celular.
 *  - cola_envio: lo que falta subir. El id creciente es el orden de envío (los padres antes que los hijos).
 *    usuario_id: quién lo registró; nunca se sube a nombre de otra cuenta. paciente_id: para vaciar lo de un paciente.
 *  - estado_sincronizacion: hasta dónde se bajó cada tabla de cada paciente ('' en las tablas sin paciente).
 */
export const ESQUEMA_V7 = `
CREATE TABLE IF NOT EXISTS cola_envio (
  id           INTEGER PRIMARY KEY AUTOINCREMENT,
  usuario_id   TEXT NOT NULL,
  paciente_id  TEXT,
  tabla        TEXT NOT NULL,
  registro_id  TEXT NOT NULL,
  operacion    TEXT NOT NULL CHECK (operacion IN ('insertar', 'actualizar')),
  carga        TEXT NOT NULL,
  intentos     INTEGER NOT NULL DEFAULT 0,
  ultimo_error TEXT,
  creado_en    TEXT NOT NULL,
  enviado_en   TEXT,
  fallido_en   TEXT
);
CREATE INDEX IF NOT EXISTS ix_cola_registro ON cola_envio (tabla, registro_id);

CREATE TABLE IF NOT EXISTS estado_sincronizacion (
  tabla        TEXT NOT NULL,
  paciente_id  TEXT NOT NULL DEFAULT '',
  ultimo_visto TEXT,
  completa_en  TEXT,
  PRIMARY KEY (tabla, paciente_id)
);
`;

/** Versión 8 (spec 005c): la persona quitó de su celular un registro que la nube no aceptó. Se marca, no se borra. */
export const ESQUEMA_V8 = `
ALTER TABLE cola_envio ADD COLUMN descartado_en TEXT;
`;

/**
 * Versión 9 (spec 022), columna por columna porque SQLite no tiene ADD COLUMN IF NOT EXISTS (ver prepararBase).
 *  - medicamento.paciente_id: nulo en el catálogo general; con valor, lo escribió ese paciente o quien le acompaña.
 *  - medicamento.es_parkinson: separa los del Parkinson de los demás. En los propios, lo que contestó la persona.
 *  - cita.especialidad_otra: la que escribió la persona cuando no está en la lista.
 */
export const COLUMNAS_V9: [tabla: string, columna: string, definicion: string][] = [
  ['medicamento', 'paciente_id', 'TEXT REFERENCES paciente(id)'],
  ['medicamento', 'es_parkinson', 'INTEGER NOT NULL DEFAULT 0'],
  ['cita', 'especialidad_otra', 'TEXT'],
];
