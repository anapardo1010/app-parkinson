import { asegurarDosis, prepararBase } from '@/data/repositorio';
import { sembrarDemo } from '@/data/semilla';
import type { Db } from '@/data/db/tipos';
import { crearDbPrueba } from './dbPrueba';

/** Base de prueba con las personas ficticias (María, Juan, Laura y Rosa). La app ya no las siembra (spec 005b). */
export async function crearDbDemo(): Promise<Db> {
  const db = await crearDbPrueba();
  await prepararBase(db);
  await db.transaccion(() => sembrarDemo(db));
  const pacientes = await db.todos<{ id: string }>('SELECT id FROM paciente WHERE eliminado_en IS NULL');
  for (const p of pacientes) await asegurarDosis(db, p.id, new Date(), 2);
  return db;
}
