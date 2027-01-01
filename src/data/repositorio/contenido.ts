import type { EpisodioFeed } from '@/features/aprende/feed';
import type { Db } from '../db/tipos';

/* ============ Contenido (público) ============ */

export type Contenido = { id: string; tipo: string; titulo: string; resumen: string | null; fuente: string | null; duracion_min: number | null };

/** Tipos de contenido para un momento de calma (spec 009). No aparecen en "Aprende". */
export const TIPOS_CALMA = ['respiracion', 'musica', 'juego'] as const;

export type ContenidoCalma = Contenido & { enlace: string | null };

export async function contenidoCalma(db: Db) {
  return db.todos<ContenidoCalma>(
    `SELECT c.id, c.tipo_contenido_codigo AS tipo, c.titulo, c.resumen, c.fuente, c.duracion_min, c.enlace
       FROM contenido c JOIN tipo_contenido t ON t.codigo = c.tipo_contenido_codigo
      WHERE c.tipo_contenido_codigo IN (${TIPOS_CALMA.map(() => '?').join(', ')})
        AND c.estado_publicacion = 'publicado' AND c.eliminado_en IS NULL
      ORDER BY t.orden, c.id`,
    [...TIPOS_CALMA],
  );
}

/* ============ Fuentes de Aprende (spec 020) ============ */

/** `imagen` es la miniatura ya guardada en el celular (data:…); nula si no se pudo descargar. */
export type Episodio = EpisodioFeed & { imagen: string | null };

export type Fuente = {
  id: string; titulo: string; resumen: string | null; enlace: string | null;
  episodios: Episodio[];
  /** Cuándo se descargaron los episodios; nulo si nunca. */
  actualizado: string | null;
};

/** Fuentes publicadas, con lo último que se descargó de cada una. Son públicas: no llevan datos de ninguna persona. */
export async function fuentesAprende(db: Db): Promise<Fuente[]> {
  const filas = await db.todos<Omit<Fuente, 'episodios'> & { episodios: string | null }>(
    `SELECT c.id, c.titulo, c.resumen, c.enlace, d.episodios, d.descargado_en AS actualizado
       FROM contenido c LEFT JOIN fuente_descarga d ON d.contenido_id = c.id
      WHERE c.tipo_contenido_codigo = 'fuente' AND c.estado_publicacion = 'publicado' AND c.eliminado_en IS NULL
      ORDER BY c.publicado_en, c.id`,
  );
  return filas.map((f) => ({ ...f, episodios: f.episodios ? JSON.parse(f.episodios) : [] }));
}

/** Reemplaza la lista guardada de una fuente. */
export async function guardarEpisodios(db: Db, fuenteId: string, episodios: Episodio[], momento: string) {
  await db.transaccion(() => db.correr(
    `INSERT INTO fuente_descarga (contenido_id, descargado_en, episodios) VALUES (?, ?, ?)
     ON CONFLICT(contenido_id) DO UPDATE SET descargado_en = excluded.descargado_en, episodios = excluded.episodios`,
    [fuenteId, momento, JSON.stringify(episodios)],
  ));
}
