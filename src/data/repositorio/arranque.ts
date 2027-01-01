import type { Db } from '../db/tipos';
import { ESQUEMA_V1, ESQUEMA_V3, ESQUEMA_V7, ESQUEMA_V8, ESQUEMA_V9 } from '../esquema';
import { cargarInstrumentos, sembrarDatosBase } from '../semilla';
import { anotarLoAnterior } from './cola';

/* ============ Arranque ============ */

/** 7 y 8 (spec 005c): cola de envío, estado de la sincronización y descarte de lo rechazado. 9 (spec 014): directorio. */
const VERSION_ACTUAL = 9;

export async function prepararBase(db: Db) {
  const version = (await db.primero<{ user_version: number }>('PRAGMA user_version'))?.user_version ?? 0;
  if (version < VERSION_ACTUAL) {
    // Base nueva: esquema completo. Una base anterior (1 a 8) solo recibe lo estructural que le falte.
    if (version < 1) await db.ejecutar(ESQUEMA_V1);
    if (version < 3) await db.ejecutar(ESQUEMA_V3);
    if (version < 7) await db.ejecutar(ESQUEMA_V7);
    // SQLite no tiene ADD COLUMN IF NOT EXISTS, y la app pudo cerrarse a medio cambio de versión.
    if (!(await db.primero("SELECT name FROM pragma_table_info('cola_envio') WHERE name = 'descartado_en'"))) await db.ejecutar(ESQUEMA_V8);
    if (!(await db.primero("SELECT name FROM pragma_table_info('contacto_directorio') WHERE name = 'direccion'"))) {
      await db.transaccion(() => db.ejecutar(ESQUEMA_V9));
    }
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
