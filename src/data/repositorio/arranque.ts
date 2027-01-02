import type { Db } from '../db/tipos';
import { COLUMNAS_V9, ESQUEMA_V1, ESQUEMA_V3, ESQUEMA_V7, ESQUEMA_V8, ESQUEMA_V10, ESQUEMA_V11, ESQUEMA_V12, ESQUEMA_V13 } from '../esquema';
import { cargarInstrumentos, sembrarDatosBase } from '../semilla';
import { anotarLoAnterior } from './cola';

/* ============ Arranque ============ */

/** 7 y 8 (spec 005c): cola de envío, estado de la sincronización y descarte. 9 (spec 022): medicamentos y especialidades propios. 10 (spec 014): directorio. 11 (spec 020): Aprende. 12 (spec 002): cuestionarios a medias. 13 (spec 006): notas para el médico. */
const VERSION_ACTUAL = 13;

/**
 * La versión 8 pudo bajar registros de alguien con la app más nueva sin sus columnas nuevas (spec 022).
 *  - Citas: se olvida hasta dónde se había bajado, para pedirlas otra vez con su especialidad.
 *  - Medicamentos escritos: se ligan a su paciente. Los que nadie usa aquí se quitan de este celular, porque quedarían
 *    como catálogo a la vista de otra persona; si hay permiso, vuelven a bajar con su paciente.
 */
async function completarLoBajado(db: Db) {
  await db.correr("DELETE FROM estado_sincronizacion WHERE tabla = 'cita'");
  const sinDueno = "paciente_id IS NULL AND id NOT LIKE 'med-%'";
  await db.correr(`UPDATE medicamento SET paciente_id = (SELECT p.paciente_id FROM prescripcion p WHERE p.medicamento_id = medicamento.id LIMIT 1) WHERE ${sinDueno}`);
  await db.correr(`DELETE FROM medicamento WHERE ${sinDueno}`);
}

export async function prepararBase(db: Db) {
  const version = (await db.primero<{ user_version: number }>('PRAGMA user_version'))?.user_version ?? 0;
  if (version < VERSION_ACTUAL) {
    // Base nueva: esquema completo. Una base anterior (1 a 12) solo recibe lo estructural que le falte.
    if (version < 1) await db.ejecutar(ESQUEMA_V1);
    if (version < 3) await db.ejecutar(ESQUEMA_V3);
    if (version < 7) await db.ejecutar(ESQUEMA_V7);
    // SQLite no tiene ADD COLUMN IF NOT EXISTS, y la app pudo cerrarse a medio cambio de versión.
    const tiene = (tabla: string, columna: string) => db.primero(`SELECT name FROM pragma_table_info('${tabla}') WHERE name = ?`, [columna]);
    if (!(await tiene('cola_envio', 'descartado_en'))) await db.ejecutar(ESQUEMA_V8);
    for (const [tabla, columna, definicion] of COLUMNAS_V9) {
      if (!(await tiene(tabla, columna))) await db.ejecutar(`ALTER TABLE ${tabla} ADD COLUMN ${columna} ${definicion}`);
    }
    if (!(await tiene('contacto_directorio', 'direccion'))) {
      await db.transaccion(() => db.ejecutar(ESQUEMA_V10));
    }
    await db.ejecutar(ESQUEMA_V11);
    await db.ejecutar(ESQUEMA_V12);
    await db.ejecutar(ESQUEMA_V13);
    await db.transaccion(async () => {
      await sembrarDatosBase(db);
      if (version >= 7 && version < 9) await completarLoBajado(db);
      // En la versión 6 ya se registraba, pero nada se subía. Antes de la 6 solo había datos ficticios.
      if (version === 6) await anotarLoAnterior(db);
    });
    await db.ejecutar(`PRAGMA user_version = ${VERSION_ACTUAL}`);
  } else {
    // Los cuestionarios se recargan siempre: si un especialista sube una versión nueva, entra sola.
    await db.transaccion(() => cargarInstrumentos(db));
  }
}
