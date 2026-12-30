import type { Db } from '../db/tipos';
import { ESQUEMA_V1, ESQUEMA_V3 } from '../esquema';
import { actualizarCalma, cargarInstrumentos, sembrarDatosDemo, sembrarEstadoOff, sembrarPrimerUso } from '../semilla';
import { asegurarDosis } from './dosis';

/* ============ Arranque ============ */

export async function prepararBase(db: Db) {
  const fila = await db.primero<{ user_version: number }>('PRAGMA user_version');
  if (!fila || fila.user_version < 1) {
    await db.ejecutar(ESQUEMA_V1);
    await db.transaccion(() => sembrarDatosDemo(db));
    await db.ejecutar('PRAGMA user_version = 1');
  } else {
    // Los cuestionarios se recargan siempre: si un especialista sube una versión nueva, entra sola.
    await db.transaccion(() => cargarInstrumentos(db));
  }
  const version = (await db.primero<{ user_version: number }>('PRAGMA user_version'))?.user_version ?? 0;
  if (version < 2) {
    // Versión 2: persona de "primer uso". Se agrega también a las bases que ya existían.
    await db.transaccion(() => sembrarPrimerUso(db));
    await db.ejecutar('PRAGMA user_version = 2');
  }
  if (version < 3) {
    // Versión 3: estado off (spec 009). Se agrega también a las bases que ya existían.
    await db.ejecutar(ESQUEMA_V3);
    await db.transaccion(() => sembrarEstadoOff(db));
    await db.ejecutar('PRAGMA user_version = 3');
  }
  if (version < 5) {
    // Versiones 4 y 5: calma con solo relajación y juegos (spec 010). La 5 quita también la meditación.
    await db.transaccion(() => actualizarCalma(db));
    await db.ejecutar('PRAGMA user_version = 5');
  }
  const pacientes = await db.todos<{ id: string }>('SELECT id FROM paciente WHERE eliminado_en IS NULL');
  for (const p of pacientes) await asegurarDosis(db, p.id, new Date(), 2);
}
