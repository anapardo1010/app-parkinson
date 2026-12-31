import { prepararBase } from '@/data/repositorio';
import { ESQUEMA_V1, ESQUEMA_V3 } from '@/data/esquema';
import type { Db } from '@/data/db/tipos';
import { crearDbPrueba } from './dbPrueba';

jest.mock('expo-crypto', () => {
  const nodeCrypto = jest.requireActual('crypto');
  return {
    randomUUID: () => nodeCrypto.randomUUID(),
    CryptoDigestAlgorithm: { SHA256: 'SHA-256' },
    digestStringAsync: async (_alg: string, texto: string) => nodeCrypto.createHash('sha256').update(texto).digest('hex'),
  };
});

const contar = async (db: Db, tabla: string) => (await db.primero<{ n: number }>(`SELECT COUNT(*) AS n FROM ${tabla}`))!.n;
const version = async (db: Db) => (await db.primero<{ user_version: number }>('PRAGMA user_version'))!.user_version;

describe('arranque de la base local (spec 005b)', () => {
  it('una base nueva no tiene personas', async () => {
    const db = await crearDbPrueba();
    await prepararBase(db);
    expect(await contar(db, 'usuario')).toBe(0);
    expect(await contar(db, 'paciente')).toBe(0);
    expect(await contar(db, 'registro_toma')).toBe(0);
    expect(await version(db)).toBe(6);
    expect(await db.primero('SELECT id FROM documento_legal WHERE id = ?', ['doc-aviso-v1'])).not.toBeNull();
    expect(await contar(db, 'medicamento')).toBeGreaterThan(0);
    expect(await contar(db, 'instrumento')).toBeGreaterThan(0);
    expect(await contar(db, 'estado_motor')).toBe(2);
  });

  it('prepararBase dos veces no duplica nada', async () => {
    const db = await crearDbPrueba();
    await prepararBase(db);
    const antes = await contar(db, 'medicamento');
    await prepararBase(db);
    expect(await contar(db, 'medicamento')).toBe(antes);
    expect(await version(db)).toBe(6);
  });

  it('una base de la versión 5 no recibe personas nuevas', async () => {
    const db = await crearDbPrueba();
    await db.ejecutar(ESQUEMA_V1);
    await db.ejecutar(ESQUEMA_V3);
    await db.ejecutar('PRAGMA user_version = 5');
    await prepararBase(db);
    expect(await contar(db, 'usuario')).toBe(0);
    expect(await version(db)).toBe(6);
  });
});
