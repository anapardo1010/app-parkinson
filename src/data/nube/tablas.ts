/** Qué se baja y en qué orden: los padres antes que los hijos (spec 005c). Mismos nombres en la nube y en el celular. */
export type TablaBajada = { tabla: string; nombre: string; columnas: string; actualiza?: boolean };

const COMUNES = 'creado_en, actualizado_en, eliminado_en';
const t = (tabla: string, nombre: string, columnas: string): TablaBajada => ({ tabla, nombre, columnas: `${columnas}, ${COMUNES}` });

const MEDICAMENTO = 'id, paciente_id, nombre_generico, nombre_comercial, presentacion, es_parkinson';

/** `nombre` es lo que lee la persona en "Bajando sus datos…". */
export const TABLAS_PACIENTE: TablaBajada[] = [
  t('paciente', 'datos generales', 'id, usuario_id, nombre_preferido, anio_nacimiento, sexo, estado_codigo, anio_diagnostico'),
  t('vinculo_acompanante', 'acompañantes', 'id, paciente_id, usuario_id, parentesco_codigo, permiso_codigo, estado_vinculo, revocado_en, avisar_off'),
  // Solo los que escribió esta persona (spec 022); el catálogo general baja en TABLAS_REFERENCIA.
  t('medicamento', 'medicamentos', MEDICAMENTO),
  t('prescripcion', 'tratamiento', 'id, paciente_id, medicamento_id, dosis_cantidad, unidad_codigo, indicaciones, fecha_inicio, fecha_fin, registrado_por'),
  t('horario_toma', 'horarios', 'id, paciente_id, prescripcion_id, hora, dias_semana'),
  t('dosis_programada', 'dosis', 'id, paciente_id, horario_toma_id, fecha_hora_programada'),
  t('registro_toma', 'tomas registradas', 'id, paciente_id, dosis_programada_id, estado_toma_codigo, hora_real, motivo_omision_codigo, registrado_por, fuente'),
  t('cita', 'citas', 'id, paciente_id, especialidad_codigo, especialidad_otra, medico, lugar, fecha_hora, recordatorio_minutos, notas, registrado_por'),
  t('nota_consulta', 'notas para el médico', 'id, paciente_id, cita_id, texto, registrado_por'),
  t('registro_estado', 'momentos en off', 'id, paciente_id, estado_motor_codigo, ocurrido_en, registrado_por, fuente'),
  t('aviso_acompanante', 'avisos', 'id, paciente_id, usuario_id, registro_estado_id, enviado_en, visto_en'),
  t('aplicacion', 'cuestionarios', 'id, instrumento_id, paciente_id, registrado_por, fuente, completado_en, puntaje'),
  t('respuesta', 'respuestas', 'id, paciente_id, aplicacion_id, pregunta_id, opcion_id, valor_numerico, valor_texto'),
];

/** Lo que publica el equipo y mencionan los registros. Solo se agrega lo que falte: lo demás ya viene en la app.
 * Con `actualiza`, lo que cambie en la nube también cambia en el celular: un teléfono corregido, un contacto retirado o una fuente nueva de Aprende. */
export const TABLAS_REFERENCIA: TablaBajada[] = [
  t('documento_legal', '', 'id, tipo_consentimiento_codigo, version, vigente_desde, resumen'),
  t('medicamento', '', MEDICAMENTO),
  t('instrumento', '', 'id, codigo, nombre, version, tipo_instrumento_codigo, frecuencia, quien_responde, licencia, provisional, activo'),
  t('pregunta', '', 'id, instrumento_id, orden, texto, tipo_respuesta_codigo, minimo, maximo, etiqueta_minimo, etiqueta_maximo, obligatoria'),
  t('opcion_respuesta', '', 'id, pregunta_id, orden, etiqueta, valor'),
  { ...t('contacto_directorio', '', 'id, categoria_codigo, nombre, descripcion, telefono, horario, direccion, estado_codigo, sitio_web, verificado_en, estado_publicacion'), actualiza: true },
  { ...t('contenido', '', 'id, tipo_contenido_codigo, titulo, resumen, enlace, fuente, anio, duracion_min, estado_publicacion, revisado_por, publicado_en'), actualiza: true },
];

export const columnasDe = (tabla: string) => [...TABLAS_PACIENTE, ...TABLAS_REFERENCIA].find((x) => x.tabla === tabla)!.columnas;
