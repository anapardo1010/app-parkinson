import type { Db } from '../db/tipos';
import { ESQUEMA_V1, ESQUEMA_V3, ESQUEMA_V7 } from '../esquema';
import { cargarInstrumentos, sembrarDatosBase } from '../semilla';
import { anotarLoAnterior } from './cola';

/* ============ Arranque ============ */

/** Versión 7 (spec 005c): cola de envío y estado de la sincronización. */
const VERSION_ACTUAL = 7;

export async function prepararBase(db: Db) {
  const version = (await db.primero<{ user_version: number }>('PRAGMA user_version'))?.user_version ?? 0;
  if (version < VERSION_ACTUAL) {
    // Base nueva: esquema completo. Una base anterior (1 a 6) solo recibe lo estructural que le falte.
    if (version < 1) await db.ejecutar(ESQUEMA_V1);
    if (version < 3) await db.ejecutar(ESQUEMA_V3);
    if (version < 7) await db.ejecutar(ESQUEMA_V7);
    await db.transaccion(async () => {
      await sembrarDatosBase(db);
      // En la versión 6 ya se registraba, pero nada se subía. Antes de la 6 solo había datos ficticios.
      if (version === 6) await anotarLoAnterior(db);
    });
    await db.ejecutar(`PRAGMA user_version = ${VERSION_ACTUAL}`);
  } else {
    // Los cuestionarios se recargan siempre: si un especialista sube una versión nueva, entra sola.
    await db.transaccion(() => cargarInstrumentos(db));
  }
}
