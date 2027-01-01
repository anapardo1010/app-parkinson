import { AHORA_SQL } from '../repositorio/utilidades';
import type { Db } from '../db/tipos';
import { insertar } from './utilidades';

/**
 * Fuentes de Aprende (spec 020). Las mismas van en Supabase (migración 0007); una prueba compara las dos.
 * Si el enlace es un canal de YouTube (/channel/UC…), la app muestra sus episodios.
 * Provisional: el texto de `resumen` lo confirma el equipo.
 */
export const FUENTES = [
  {
    id: 'fuente-resignificando', titulo: 'Resignificando el Parkinson MX',
    resumen: 'Podcast con conversaciones sobre el Parkinson: ciencia, familia, música y vida diaria.',
    enlace: 'https://www.youtube.com/channel/UCHXudmvU6djvgN0ZvgCqgHg',
  },
];

/** Pone las fuentes y retira el contenido ficticio de la demo, sin borrarlo. Se puede correr más de una vez. */
export async function sembrarAprende(db: Db) {
  await db.correr(
    `UPDATE contenido SET eliminado_en = ${AHORA_SQL}, actualizado_en = ${AHORA_SQL}
      WHERE id IN ('cont-video-1', 'cont-art-1', 'cont-art-2', 'cont-nov-1') AND eliminado_en IS NULL`,
  );
  for (const f of FUENTES) {
    await insertar(db, 'contenido', { ...f, tipo_contenido_codigo: 'fuente', estado_publicacion: 'publicado', publicado_en: '2026-12-31' });
  }
}
