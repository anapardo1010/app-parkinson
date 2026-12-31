import type { Db } from '../db/tipos';
import { ESQUEMA_V1, ESQUEMA_V3 } from '../esquema';
import { cargarInstrumentos, sembrarDatosBase } from '../semilla';
import { asegurarDosis } from './dosis';

/* ============ Arranque ============ */

/** Versión 6 (spec 005b): la base ya no siembra personas ficticias. */
const VERSION_ACTUAL = 6;

export async function prepararBase(db: Db) {
  const version = (await db.primero<{ user_version: number }>('PRAGMA user_version'))?.user_version ?? 0;
  if (version < VERSION_ACTUAL) {
    // Base nueva: esquema completo. Una base anterior (1 a 5) solo recibe lo estructural que le falte.
    if (version < 1) await db.ejecutar(ESQUEMA_V1);
    if (version < 3) await db.ejecutar(ESQUEMA_V3);
    await db.transaccion(() => sembrarDatosBase(db));
    await db.ejecutar(`PRAGMA user_version = ${VERSION_ACTUAL}`);
  } else {
    // Los cuestionarios se recargan siempre: si un especialista sube una versión nueva, entra sola.
    await db.transaccion(() => cargarInstrumentos(db));
  }
  const pacientes = await db.todos<{ id: string }>('SELECT id FROM paciente WHERE eliminado_en IS NULL');
  for (const p of pacientes) await asegurarDosis(db, p.id, new Date(), 2);
}
