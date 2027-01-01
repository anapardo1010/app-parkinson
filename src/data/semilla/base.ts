import { fechaISO, sumarDias } from '@/lib/fechas';
import type { Db } from '../db/tipos';
import { actualizarCalma } from './calma';
import { sembrarCatalogos } from './catalogos';
import { cargarInstrumentos } from './instrumentos';
import { MEDICAMENTOS } from './medicamentos';
import { insertar } from './utilidades';

/**
 * Datos base de la app real (spec 005b): catálogos, cuestionarios, documentos legales, catálogo de medicamentos,
 * contenido y directorio. **Sin personas.** Se puede correr más de una vez (INSERT OR IGNORE).
 * Las personas ficticias viven en demo.ts y solo se usan en pruebas.
 */
export async function sembrarDatosBase(db: Db, hoy = new Date()) {
  await sembrarCatalogos(db);
  await cargarInstrumentos(db);

  // Documentos legales (textos reales los redactará el asesor legal)
  // Misma fecha que supabase/migrations/0004_datos_iniciales.sql.
  const vigente = '2026-12-30';
  await insertar(db, 'documento_legal', { id: 'doc-aviso-v1', tipo_consentimiento_codigo: 'aviso_privacidad', version: '1', vigente_desde: vigente, resumen: '[Texto del aviso de privacidad pendiente del asesor legal]' });
  await insertar(db, 'documento_legal', { id: 'doc-investigacion-v1', tipo_consentimiento_codigo: 'investigacion', version: '1', vigente_desde: vigente, resumen: '[Texto del consentimiento de investigación pendiente del comité de ética]' });

  // Catálogo general de medicamentos. También actualiza los que ya estaban en el celular.
  for (const [id, generico, comercial, presentacion] of MEDICAMENTOS) {
    await db.correr(
      `INSERT INTO medicamento (id, nombre_generico, nombre_comercial, presentacion, es_parkinson) VALUES (?, ?, ?, ?, 1)
       ON CONFLICT(id) DO UPDATE SET nombre_generico = excluded.nombre_generico, nombre_comercial = excluded.nombre_comercial,
         presentacion = excluded.presentacion, es_parkinson = excluded.es_parkinson`,
      [id, generico, comercial, presentacion],
    );
  }

  // Contenido de ejemplo (títulos ilustrativos; el contenido real lo produce y revisa el equipo)
  const contenido: [string, string, string, string | null, string | null][] = [
    ['cont-video-1', 'video', '¿Qué es el Parkinson?', 'Explicación breve de la enfermedad y su tratamiento.', null],
    ['cont-art-1', 'articulo', 'Ejercicio y síntomas motores: lo que dice la investigación', 'Resumen en palabras simples de un artículo científico.', '[Revista, año]'],
    ['cont-art-2', 'articulo', 'Sueño y Parkinson: por qué cambia y qué ayuda', 'Resumen en palabras simples de un artículo científico.', '[Revista, año]'],
    ['cont-nov-1', 'novedad', '11 de abril, Día Mundial del Parkinson', 'Actividades y campañas de concientización.', '[Fuente]'],
  ];
  for (const [id, tipo, titulo, resumen, fuente] of contenido) {
    await insertar(db, 'contenido', {
      id, tipo_contenido_codigo: tipo, titulo, resumen, fuente, estado_publicacion: 'publicado',
      revisado_por: '[Especialista]', publicado_en: fechaISO(sumarDias(hoy, -5)),
    });
  }

  // Directorio con espacios para que el equipo capture los contactos oficiales
  const contactos: [string, string, string, string][] = [
    ['dir-1', 'hospital', '[Instituto o clínica de neurología]', 'Citas lun a vie'],
    ['dir-2', 'salud_mental', '[Línea de apoyo psicológico]', '24 horas'],
    ['dir-3', 'estancia', '[Estancia de día para adultos mayores]', 'Lun a vie'],
    ['dir-4', 'asociacion', '[Asociación de pacientes con Parkinson]', 'Grupos de apoyo'],
  ];
  for (const [id, categoria, nombre, horario] of contactos) {
    await insertar(db, 'contacto_directorio', {
      id, categoria_codigo: categoria, nombre, horario, telefono: null, estado_codigo: 'CDMX',
      verificado_en: null, estado_publicacion: 'publicado',
    });
  }

  // Estado off (spec 009) y contenido para un momento de calma.
  await insertar(db, 'estado_motor', { codigo: 'off', etiqueta: 'En off', orden: 0 });
  await insertar(db, 'estado_motor', { codigo: 'on', etiqueta: 'En on', orden: 1 });

  const tipos: [string, string][] = [
    ['respiracion', 'Respiración'],
    ['meditacion', 'Meditación'],
    ['musica', 'Música'],
    ['podcast', 'Podcast'],
    ['pelicula', 'Película'],
    ['libro', 'Libro'],
    ['juego', 'Juego'],
  ];
  for (const [i, [codigo, etiqueta]] of tipos.entries()) {
    await insertar(db, 'tipo_contenido', { codigo, etiqueta, orden: 10 + i });
  }

  // Contenido de ejemplo: el real lo elige y revisa el equipo. "app:" abre una pantalla de la propia app.
  const calma: [string, string, string, string, number | null, string | null][] = [
    ['calma-1', 'respiracion', 'Respiración guiada', 'Siga el círculo: inhale cuando crece y exhale cuando se hace pequeño.', 3, 'app:/calma/respiracion'],
    ['calma-2', 'meditacion', 'Meditación para un momento difícil', 'Audio guiado para soltar la tensión del cuerpo.', 8, null],
    ['calma-3', 'musica', 'Música tranquila', 'Lista de canciones suaves para escuchar con los ojos cerrados.', 20, null],
    ['calma-4', 'podcast', 'Historias que acompañan', 'Personas con Parkinson cuentan qué les ayuda en un off.', 15, null],
    ['calma-5', 'pelicula', 'Una película ligera', 'Una comedia familiar para distraerse un rato.', 95, null],
    ['calma-6', 'libro', 'Un cuento corto', 'Lectura breve, con letra grande.', 10, null],
    ['calma-7', 'juego', 'Juego de memoria', 'Encuentre las parejas. Tarjetas grandes y sin tiempo.', null, 'app:/calma/memoria'],
  ];
  for (const [id, tipo, titulo, resumen, duracion, enlace] of calma) {
    await insertar(db, 'contenido', {
      id, tipo_contenido_codigo: tipo, titulo, resumen, duracion_min: duracion, enlace,
      estado_publicacion: 'publicado', revisado_por: '[Especialista]', publicado_en: fechaISO(hoy),
    });
  }

  await actualizarCalma(db, hoy);
}
