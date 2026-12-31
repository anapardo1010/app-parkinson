/**
 * Esquema de la base de datos (versión 1).
 *
 * Mismo modelo que se usará en Supabase (PostgreSQL). En la demo corre en SQLite,
 * dentro del celular. Reglas del modelo (ver "Modelo de datos" en la definición técnica):
 *  - Una tabla, un concepto.
 *  - Catálogos en lugar de listas fijas: agregar una opción es insertar una fila.
 *  - Cuestionarios como datos (instrumento → pregunta → opcion_respuesta; aplicacion → respuesta).
 *  - Nunca se borra físicamente: columna eliminado_en.
 *  - Los registros clínicos solo se agregan; una corrección crea un registro nuevo.
 *  - Toda tabla de salud lleva paciente_id directamente (para las reglas de acceso).
 */

export const comunes = `
  creado_en      TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%S', 'now', 'localtime')),
  actualizado_en TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%S', 'now', 'localtime')),
  eliminado_en   TEXT`;

export const catalogo = (nombre: string) => `
CREATE TABLE IF NOT EXISTS ${nombre} (
  codigo   TEXT PRIMARY KEY,
  etiqueta TEXT NOT NULL,
  orden    INTEGER NOT NULL DEFAULT 0,
  activo   INTEGER NOT NULL DEFAULT 1
);`;

export const CATALOGOS = [
  'parentesco',
  'permiso',
  'estado_toma',
  'motivo_omision',
  'unidad_dosis',
  'especialidad',
  'tipo_consentimiento',
  'tipo_contenido',
  'categoria_directorio',
  'estado',
  'tipo_instrumento',
  'tipo_respuesta',
] as const;
