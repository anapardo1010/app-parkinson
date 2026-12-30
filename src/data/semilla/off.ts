import { aFecha, fechaHoraISO, fechaISO } from '@/lib/fechas';
import type { Db } from '../db/tipos';
import { DEMO } from './demo';
import { crearAzar, insertar } from './utilidades';

/**
 * Estado off (desde la versión 3 de la base, spec 009). DATOS FICTICIOS.
 *  - Catálogo de estado motor y contenido de ejemplo para un momento de calma.
 *  - María eligió que Juan reciba sus avisos; Laura no.
 *  - Off de María en sus 30 días: suelen llegar entre 2 h 45 min y 3 h 25 min después de las tomas
 *    de la mañana y de la tarde, para que en la demo se vea un patrón.
 */
export async function sembrarEstadoOff(db: Db, hoy = new Date()) {
  const azar = crearAzar(7);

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

  await db.correr("UPDATE vinculo_acompanante SET avisar_off = 1 WHERE id = 'vin-juan'");

  // Off después de las tomas de levodopa de las 8:00 y las 14:00 que se registraron como tomadas.
  const tomas = await db.todos<{ hora_real: string }>(
    `SELECT r.hora_real FROM registro_toma r
       JOIN dosis_programada d ON d.id = r.dosis_programada_id
       JOIN horario_toma h ON h.id = d.horario_toma_id
      WHERE r.paciente_id = ? AND h.prescripcion_id = 'presc-levodopa' AND h.hora IN ('08:00', '14:00')
        AND r.estado_toma_codigo IN ('tomada', 'tarde') AND r.hora_real IS NOT NULL AND r.eliminado_en IS NULL
      ORDER BY r.hora_real`,
    [DEMO.paciente],
  );
  const ahora = hoy.getTime();
  for (const [n, t] of tomas.entries()) {
    if (azar() >= 0.5) continue;
    const inicio = new Date(aFecha(t.hora_real).getTime() + Math.round(165 + azar() * 40) * 60000);
    const fin = new Date(inicio.getTime() + Math.round(35 + azar() * 40) * 60000);
    if (fin.getTime() > ahora - 10 * 60000) continue; // en la demo nadie empieza en off
    const quien = azar() < 0.15 ? DEMO.juan : DEMO.maria;
    const fuente = quien === DEMO.maria ? 'paciente' : 'observado';
    const off = `est-off-${n}`;
    await insertar(db, 'registro_estado', {
      id: off, paciente_id: DEMO.paciente, estado_motor_codigo: 'off', ocurrido_en: fechaHoraISO(inicio), registrado_por: quien, fuente,
    });
    await insertar(db, 'registro_estado', {
      id: `est-on-${n}`, paciente_id: DEMO.paciente, estado_motor_codigo: 'on', ocurrido_en: fechaHoraISO(fin), registrado_por: quien, fuente,
    });
    if (quien === DEMO.maria) {
      await insertar(db, 'aviso_acompanante', {
        id: `avi-${n}`, paciente_id: DEMO.paciente, usuario_id: DEMO.juan, registro_estado_id: off,
        enviado_en: fechaHoraISO(inicio), visto_en: fechaHoraISO(new Date(inicio.getTime() + 5 * 60000)),
      });
    }
  }
}
