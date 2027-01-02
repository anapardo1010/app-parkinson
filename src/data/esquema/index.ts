import { catalogo, CATALOGOS } from './comunes';
import { SQL_AUDITORIA } from './auditoria';
import { SQL_CONTENIDO } from './contenido';
import { SQL_CUESTIONARIOS } from './cuestionarios';
import { SQL_INDICES } from './indices';
import { SQL_PERSONAS } from './personas';
import { SQL_TRATAMIENTO } from './tratamiento';

export { CATALOGOS } from './comunes';
export { COLUMNAS_V9, ESQUEMA_V3, ESQUEMA_V7, ESQUEMA_V8, ESQUEMA_V10, ESQUEMA_V11, ESQUEMA_V12, ESQUEMA_V13 } from './versiones';

/**
 * Esquema de la base de datos (versión 1), armado por secciones.
 * El texto es idéntico al de antes de dividirlo (lo comprueba tests/esquema.test.ts).
 * Las versiones posteriores van en versiones.ts.
 */
export const ESQUEMA_V1 = `
PRAGMA foreign_keys = ON;

${CATALOGOS.map(catalogo).join('\n')}

${SQL_PERSONAS}

${SQL_TRATAMIENTO}

${SQL_CUESTIONARIOS}

${SQL_CONTENIDO}

${SQL_AUDITORIA}

${SQL_INDICES}
`;

/** Las 25 tablas del modelo (sin contar catálogos). Se usa en pruebas. */
export const TABLAS = [
  'usuario', 'paciente', 'vinculo_acompanante', 'invitacion', 'documento_legal', 'consentimiento',
  'medicamento', 'prescripcion', 'horario_toma', 'dosis_programada', 'registro_toma', 'cita',
  'instrumento', 'pregunta', 'opcion_respuesta', 'aplicacion', 'respuesta',
  'contenido', 'contacto_directorio', 'reporte_contacto',
  'bitacora_acceso', 'exportacion_investigacion',
  'registro_estado', 'aviso_acompanante',
  'nota_consulta',
] as const;
