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

/**
 * Versión 10 (spec 014): dirección de los contactos, y avisos de lugares que aún no están en el directorio.
 * SQLite no quita un NOT NULL: reporte_contacto se copia a una tabla nueva. Se corre completa dentro de una transacción.
 */
export const ESQUEMA_V10 = `
ALTER TABLE contacto_directorio ADD COLUMN direccion TEXT;

CREATE TABLE reporte_contacto_v10 (
  id            TEXT PRIMARY KEY,
  contacto_id   TEXT REFERENCES contacto_directorio(id),
  estado_codigo TEXT REFERENCES estado(codigo),     -- lugar sugerido en un estado, sin contacto
  usuario_id    TEXT REFERENCES usuario(id),
  comentario    TEXT,${comunes},
  CHECK (contacto_id IS NOT NULL OR estado_codigo IS NOT NULL)
);
INSERT INTO reporte_contacto_v10 (id, contacto_id, usuario_id, comentario, creado_en, actualizado_en, eliminado_en)
  SELECT id, contacto_id, usuario_id, comentario, creado_en, actualizado_en, eliminado_en FROM reporte_contacto;
DROP TABLE reporte_contacto;
ALTER TABLE reporte_contacto_v10 RENAME TO reporte_contacto;
`;

/**
 * Versión 11 (spec 020). Solo existe en el celular: la última lista de episodios de cada fuente de Aprende.
 * Una fila por fuente; cada descarga reemplaza la lista completa. `episodios` es JSON, con las miniaturas incluidas.
 */
export const ESQUEMA_V11 = `
CREATE TABLE IF NOT EXISTS fuente_descarga (
  contenido_id  TEXT PRIMARY KEY REFERENCES contenido(id),
  descargado_en TEXT NOT NULL,
  episodios     TEXT NOT NULL
);
`;

/**
 * Versión 12 (spec 002). Solo existe en el celular: nunca se sube.
 *  - respuestas: lo contestado de un cuestionario a medias (JSON). Se vacía al terminar.
 *  - empezado_en: cuándo se contestó la primera. Desde ahí vence, aunque se siga avanzando.
 *  - pospuesto_hasta: la tarjeta de Hoy no sale antes de ese día.
 */
export const ESQUEMA_V12 = `
CREATE TABLE IF NOT EXISTS cuestionario_en_curso (
  usuario_id      TEXT NOT NULL,
  paciente_id     TEXT NOT NULL,
  instrumento_id  TEXT NOT NULL,
  indice          INTEGER NOT NULL DEFAULT 0,
  respuestas      TEXT,
  empezado_en     TEXT,
  pospuesto_hasta TEXT,
  PRIMARY KEY (usuario_id, paciente_id, instrumento_id)
);
`;

/**
 * Versión 13 (spec 006): notas para el médico. Solo se agregan: al guardar otra vez se agrega una fila y se muestra la más
 * reciente. `cita_id` es nula si no había próxima cita. `texto` vacío = la persona borró sus notas.
 * Es texto libre con datos de salud: no se exporta (spec 007) y se vacía al anonimizar (spec 021).
 */
export const ESQUEMA_V13 = `
CREATE TABLE IF NOT EXISTS nota_consulta (
  id             TEXT PRIMARY KEY,
  paciente_id    TEXT NOT NULL REFERENCES paciente(id),
  cita_id        TEXT REFERENCES cita(id),
  texto          TEXT NOT NULL,
  registrado_por TEXT REFERENCES usuario(id),${comunes}
);
CREATE INDEX IF NOT EXISTS ix_nota_consulta ON nota_consulta (paciente_id, cita_id, creado_en);
`;
