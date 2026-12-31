export type Valor = string | number | null;

/**
 * Interfaz mínima de base de datos. La implementan:
 *  - conexion.ts      → celular (expo-sqlite)
 *  - conexion.web.ts  → navegador (sql.js), versión web
 * El resto de la app solo conoce esta interfaz.
 */
export interface Db {
  ejecutar(sql: string): Promise<void>;
  correr(sql: string, parametros?: Valor[]): Promise<void>;
  todos<T>(sql: string, parametros?: Valor[]): Promise<T[]>;
  primero<T>(sql: string, parametros?: Valor[]): Promise<T | null>;
  /** Toda escritura va aquí dentro, nunca una dentro de otra (ver serializar.ts). */
  transaccion(tarea: () => Promise<void>): Promise<void>;
  /** Borra la base local por completo (pruebas). Al salir o bloquear la cuenta se usa vaciarDatos. */
  destruir(): Promise<void>;
}
