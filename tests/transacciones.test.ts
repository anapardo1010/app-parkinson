import type { Db } from '@/data/db/tipos';
import { crearDbPrueba } from './dbPrueba';

/** La sincronización escribe en segundo plano mientras la persona registra una dosis (spec 005c). */
describe('transacciones en fila', () => {
  let db: Db;
  beforeEach(async () => {
    db = await crearDbPrueba();
    await db.ejecutar('CREATE TABLE t (n INTEGER)');
  });
  const pausa = () => new Promise((r) => setTimeout(r, 5));
  const agregar = (n: number) => db.transaccion(async () => {
    await pausa();
    await db.correr('INSERT INTO t VALUES (?)', [n]);
    await pausa();
  });

  it('dos transacciones a la vez no chocan', async () => {
    await Promise.all([agregar(1), agregar(2)]);
    expect(await db.todos('SELECT n FROM t ORDER BY n')).toEqual([{ n: 1 }, { n: 2 }]);
  });

  it('una que falla se deshace sola y no detiene a la siguiente', async () => {
    const mala = db.transaccion(async () => {
      await db.correr('INSERT INTO t VALUES (9)');
      await pausa();
      throw new Error('falla');
    });
    const buena = agregar(3);
    await expect(mala).rejects.toThrow('falla');
    await buena;
    expect(await db.todos('SELECT n FROM t')).toEqual([{ n: 3 }]);
  });
});
