/** Número al azar entre 0 (incluido) y 1 (excluido). Se puede fijar una semilla para las pruebas. */
export type Azar = () => number;

/** Generador con semilla (congruencial lineal): mismo resultado cada vez que se usa la misma semilla. */
export function crearAzar(semilla: number): Azar {
  let s = semilla >>> 0;
  return () => {
    s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

/** Copia barajada (Fisher-Yates). */
export function barajar<T>(lista: readonly T[], azar: Azar = Math.random): T[] {
  const copia = [...lista];
  for (let i = copia.length - 1; i > 0; i--) {
    const j = Math.floor(azar() * (i + 1));
    [copia[i], copia[j]] = [copia[j], copia[i]];
  }
  return copia;
}
