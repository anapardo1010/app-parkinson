import type { Db } from '../db/tipos';

/** Dice si la sincronización todavía debe seguir. Pasa a `false` al cerrar sesión. */
export type Seguir = () => boolean;

export class Cancelada extends Error {}

/**
 * Escribe solo si la sesión sigue abierta. Se revisa **ya dentro** de la transacción: como van en fila, si alguien cerró
 * sesión y vació el celular mientras tanto, aquí ya se sabe y no se vuelve a escribir nada.
 */
export function enTransaccion(db: Db, seguir: Seguir, tarea: () => Promise<void>) {
  return db.transaccion(async () => {
    if (!seguir()) throw new Cancelada();
    await tarea();
  });
}
