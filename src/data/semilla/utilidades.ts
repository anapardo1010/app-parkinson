import type { Db, Valor } from '../db/tipos';

/**
 * DATOS FICTICIOS para la demo. Ningún dato corresponde a una persona real.
 * Se generan relativos a la fecha de hoy, para que la demo siempre se vea "al día".
 */

export async function insertar(db: Db, tabla: string, fila: Record<string, Valor | boolean | undefined>) {
  const columnas = Object.keys(fila).filter((c) => fila[c] !== undefined);
  const valores = columnas.map((c) => {
    const v = fila[c];
    return typeof v === 'boolean' ? (v ? 1 : 0) : (v as Valor);
  });
  await db.correr(
    `INSERT OR IGNORE INTO ${tabla} (${columnas.join(', ')}) VALUES (${columnas.map(() => '?').join(', ')})`,
    valores,
  );
}

/* ---------- Generador pseudoaleatorio con semilla fija (la demo siempre se ve igual) ---------- */

export function crearAzar(semilla: number) {
  let s = semilla;
  return () => {
    s = (s * 1664525 + 1013904223) % 4294967296;
    return s / 4294967296;
  };
}
