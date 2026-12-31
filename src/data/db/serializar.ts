import type { Db } from './tipos';

/**
 * Forma las transacciones en fila. La app usa una sola conexión y la sincronización (spec 005c) escribe en segundo
 * plano: sin esto, registrar una dosis en ese momento fallaría con "cannot start a transaction within a transaction".
 *
 * Reglas para quien escriba datos: siempre dentro de `transaccion` (si no, la escritura puede caer dentro de una
 * ajena que se deshaga) y nunca una transacción dentro de otra (se esperarían para siempre).
 */
export function serializar(db: Db): Db {
  let ultima: Promise<unknown> = Promise.resolve();
  return {
    ...db,
    transaccion: (tarea) => {
      const turno = ultima.then(() => db.transaccion(tarea));
      ultima = turno.catch(() => {});
      return turno;
    },
  };
}
