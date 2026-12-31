import * as SQLite from 'expo-sqlite';
import { serializar } from './serializar';
import type { Db, Valor } from './tipos';

const NOMBRE = 'tulipan.db';
/** Base de la demo (hasta el spec 005b). Solo tenía datos ficticios: se borra al abrir. */
const NOMBRE_DEMO = 'parkinson-demo.db';

/** Conexión en el celular con expo-sqlite. */
export async function abrirConexion(): Promise<Db> {
  const db = await SQLite.openDatabaseAsync(NOMBRE);
  await db.execAsync('PRAGMA journal_mode = WAL; PRAGMA foreign_keys = ON;');
  await SQLite.deleteDatabaseAsync(NOMBRE_DEMO).catch(() => {});

  return serializar({
    ejecutar: (sql) => db.execAsync(sql),
    correr: async (sql, parametros: Valor[] = []) => {
      await db.runAsync(sql, parametros);
    },
    todos: <T,>(sql: string, parametros: Valor[] = []) => db.getAllAsync<T>(sql, parametros),
    primero: <T,>(sql: string, parametros: Valor[] = []) => db.getFirstAsync<T>(sql, parametros),
    transaccion: (tarea) => db.withTransactionAsync(tarea),
    destruir: async () => {
      await db.closeAsync();
      await SQLite.deleteDatabaseAsync(NOMBRE);
    },
  });
}
