import { nuevoId } from '@/lib/id';
import type { Db } from '../db/tipos';
import { cambiarFila, registrarFila } from './cola';
import { exigir } from './permisos';

/* ============ Directorio de apoyo (spec 014) ============ */

/** La 1.0 es para Puebla: va primero en la lista y es donde empieza quien no tiene estado en su perfil. */
const ESTADO_INICIAL = 'PUE';

export type Contacto = {
  id: string; categoria: string; categoriaEtiqueta: string; nombre: string; descripcion: string | null; telefono: string | null;
  horario: string | null; direccion: string | null; sitio_web: string | null; verificado_en: string | null;
};

/** Contactos publicados de un estado. Son públicos: no llevan datos de ninguna persona. */
export async function contactosDirectorio(db: Db, estado: string) {
  return db.todos<Contacto>(
    `SELECT c.id, c.categoria_codigo AS categoria, cd.etiqueta AS categoriaEtiqueta, c.nombre, c.descripcion, c.telefono, c.horario,
            c.direccion, c.sitio_web, c.verificado_en
       FROM contacto_directorio c JOIN categoria_directorio cd ON cd.codigo = c.categoria_codigo
      WHERE c.estado_codigo = ? AND c.estado_publicacion = 'publicado' AND c.eliminado_en IS NULL ORDER BY cd.orden, c.nombre`,
    [estado],
  );
}

export async function estadosDirectorio(db: Db) {
  return db.todos<{ codigo: string; etiqueta: string }>(
    'SELECT codigo, etiqueta FROM estado WHERE activo = 1 ORDER BY codigo <> ?, orden', [ESTADO_INICIAL],
  );
}

/** En qué estado abre el directorio: el del perfil del paciente, que es un dato suyo. */
export async function estadoInicialDirectorio(db: Db, usuarioId: string, pacienteId: string) {
  await exigir(db, usuarioId, pacienteId, 'ver');
  const p = await db.primero<{ estado_codigo: string | null }>('SELECT estado_codigo FROM paciente WHERE id = ?', [pacienteId]);
  return p?.estado_codigo ?? ESTADO_INICIAL;
}

async function guardarReporte(db: Db, usuarioId: string, reporte: { contacto_id: string | null; estado_codigo: string | null; comentario: string | null }) {
  const id = nuevoId();
  await db.transaccion(() => registrarFila(db, usuarioId, 'reporte_contacto', { id, usuario_id: usuarioId, ...reporte }));
  return id;
}

/** "Este dato está mal". El comentario es opcional. Devuelve el id, para poder deshacerlo. */
export const reportarContacto = (db: Db, usuarioId: string, contactoId: string, comentario: string) =>
  guardarReporte(db, usuarioId, { contacto_id: contactoId, estado_codigo: null, comentario: comentario.trim() || null });

/** La persona conoce un lugar en un estado que todavía no tiene contactos. */
export async function sugerirContacto(db: Db, usuarioId: string, estado: string, comentario: string) {
  if (!comentario.trim()) throw new Error('Falta escribir qué lugar conoce.');
  return guardarReporte(db, usuarioId, { contacto_id: null, estado_codigo: estado, comentario: comentario.trim() });
}

export async function deshacerReporte(db: Db, usuarioId: string, reporteId: string) {
  const r = await db.primero('SELECT id FROM reporte_contacto WHERE id = ? AND usuario_id = ? AND eliminado_en IS NULL', [reporteId, usuarioId]);
  if (!r) throw new Error('Reporte no encontrado');
  await db.transaccion(() => cambiarFila(db, usuarioId, 'reporte_contacto', reporteId, { eliminado_en: new Date() }));
}
