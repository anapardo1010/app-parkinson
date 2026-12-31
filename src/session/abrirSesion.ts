import type { Db } from '@/data/db/tipos';

export type Dependencias = {
  leerUsuarioActivo: () => Promise<string | null>;
  /** Usuario de la sesión de Supabase guardada, o null. Puede fallar sin internet. */
  sesionNube: () => Promise<{ id: string; email?: string | null } | null>;
  /** Cuánto esperar a Supabase. Sin red, renovar la sesión puede tardar decenas de segundos. */
  esperaMs?: number;
};

export type SesionAbierta = { usuarioId: string | null; authId: string | null; correo: string | null };

/**
 * Qué cuenta abre la app. La base local manda: sin internet se entra con el último usuario activo
 * (constitución §6). Si la sesión de la nube es de otra cuenta, esa persona está registrándose.
 */
export async function abrirSesion(db: Db, d: Dependencias): Promise<SesionAbierta> {
  const activo = await d.leerUsuarioActivo().catch(() => null);
  const nube = await Promise.race([
    d.sesionNube().catch(() => null),
    new Promise<null>((listo) => setTimeout(() => listo(null), d.esperaMs ?? 2500)),
  ]);
  const existe = activo ? !!(await db.primero('SELECT id FROM usuario WHERE id = ? AND eliminado_en IS NULL', [activo])) : false;
  const usuarioId = existe && (!nube || nube.id === activo) ? activo : null;
  return { usuarioId, authId: nube?.id ?? null, correo: nube?.email ?? null };
}
