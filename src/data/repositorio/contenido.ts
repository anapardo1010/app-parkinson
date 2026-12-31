import type { Db } from '../db/tipos';

/* ============ Contenido y directorio (públicos) ============ */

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

export type Contacto = {
  id: string; categoria: string; categoriaEtiqueta: string; nombre: string; telefono: string | null;
  horario: string | null; estado: string | null; verificado_en: string | null;
};

export async function contactosDirectorio(db: Db) {
  return db.todos<Contacto>(
    `SELECT c.id, c.categoria_codigo AS categoria, cd.etiqueta AS categoriaEtiqueta, c.nombre, c.telefono, c.horario,
            e.etiqueta AS estado, c.verificado_en
       FROM contacto_directorio c JOIN categoria_directorio cd ON cd.codigo = c.categoria_codigo
       LEFT JOIN estado e ON e.codigo = c.estado_codigo
      WHERE c.estado_publicacion = 'publicado' AND c.eliminado_en IS NULL ORDER BY cd.orden, c.nombre`,
  );
}

export async function categoriasDirectorio(db: Db) {
  return db.todos<{ codigo: string; etiqueta: string }>('SELECT codigo, etiqueta FROM categoria_directorio WHERE activo = 1 ORDER BY orden');
}
