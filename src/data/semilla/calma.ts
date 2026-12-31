import { fechaISO } from '@/lib/fechas';
import type { Db } from '../db/tipos';
import { insertar } from './utilidades';

/**
 * Spec 010: la pantalla de calma tiene solo relajación y juegos, y todo abre una pantalla de la propia app.
 * Lo que se quita (meditación, podcast, película, libro) se marca con `eliminado_en`; no se borra.
 * Se puede correr más de una vez: la versión 4 la aplicó sin quitar la meditación y la 5 la vuelve a aplicar.
 */
export async function actualizarCalma(db: Db, hoy = new Date()) {
  const ahora = "strftime('%Y-%m-%dT%H:%M:%S', 'now', 'localtime')";
  const cambios: [string, string, string, number | null, string][] = [
    ['calma-1', 'Respiración guiada', 'Siga el círculo con música suave de fondo.', 3, 'app:/calma/respiracion'],
    ['calma-3', 'Sonidos tranquilos', 'Lluvia, olas o música suave, con una imagen que se mueve despacio.', null, 'app:/calma/sonidos'],
    ['calma-7', 'Memoria', 'Encuentre las parejas. Tres niveles, sin tiempo.', null, 'app:/calma/memoria'],
  ];
  for (const [id, titulo, resumen, duracion, enlace] of cambios) {
    await db.correr(
      `UPDATE contenido SET titulo = ?, resumen = ?, duracion_min = ?, enlace = ?, actualizado_en = ${ahora} WHERE id = ?`,
      [titulo, resumen, duracion, enlace, id],
    );
  }
  await db.correr(
    `UPDATE contenido SET eliminado_en = ${ahora}, actualizado_en = ${ahora}
      WHERE id IN ('calma-2', 'calma-4', 'calma-5', 'calma-6') AND eliminado_en IS NULL`,
  );
  const nuevos: [string, string, string][] = [
    ['calma-8', 'Sudoku', 'Ponga los números sin repetir. Tableros pequeños, sin tiempo.'],
    ['calma-9', 'Ordena las letras', 'Toque las letras en orden para formar la palabra.'],
  ];
  for (const [id, titulo, resumen] of nuevos) {
    await insertar(db, 'contenido', {
      id, tipo_contenido_codigo: 'juego', titulo, resumen, enlace: `app:/calma/${id === 'calma-8' ? 'sudoku' : 'palabras'}`,
      estado_publicacion: 'publicado', revisado_por: '[Especialista]', publicado_en: fechaISO(hoy),
    });
  }
}
