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

export async function contenidoPublicado(db: Db) {
  return db.todos<Contenido>(
    `SELECT id, tipo_contenido_codigo AS tipo, titulo, resumen, fuente, duracion_min FROM contenido
      WHERE estado_publicacion = 'publicado' AND eliminado_en IS NULL ORDER BY publicado_en DESC, id`,
  );
}
