import { Azar, barajar } from './azar';

/**
 * Sudoku que se crea al momento (spec 010). Solo 4×4 y 6×6: un 9×9 no cabe con casillas de 56 px.
 * 0 = casilla vacía.
 */

export type TamanoSudoku = 4 | 6;

export type Sudoku = {
  tamano: TamanoSudoku;
  cajaFilas: number;
  cajaColumnas: number;
  inicial: number[][];
  solucion: number[][];
};

const CAJA: Record<TamanoSudoku, [number, number]> = { 4: [2, 2], 6: [2, 3] };

/** Casillas con número al empezar. Más pistas = más fácil. */
const PISTAS: Record<TamanoSudoku, number> = { 4: 7, 6: 16 };

export function cajaDe(tamano: TamanoSudoku) {
  const [cajaFilas, cajaColumnas] = CAJA[tamano];
  return { cajaFilas, cajaColumnas };
}

/** ¿Se puede poner `n` en (f, c) sin repetir en fila, columna ni caja? No mira la propia casilla. */
export function cabe(tablero: number[][], f: number, c: number, n: number, tamano: TamanoSudoku): boolean {
  const { cajaFilas, cajaColumnas } = cajaDe(tamano);
  for (let i = 0; i < tamano; i++) {
    if (i !== c && tablero[f][i] === n) return false;
    if (i !== f && tablero[i][c] === n) return false;
  }
  const f0 = Math.floor(f / cajaFilas) * cajaFilas;
  const c0 = Math.floor(c / cajaColumnas) * cajaColumnas;
  for (let i = f0; i < f0 + cajaFilas; i++) {
    for (let j = c0; j < c0 + cajaColumnas; j++) {
      if ((i !== f || j !== c) && tablero[i][j] === n) return false;
    }
  }
  return true;
}

function primeraVacia(tablero: number[][]): [number, number] | null {
  for (let f = 0; f < tablero.length; f++) {
    for (let c = 0; c < tablero.length; c++) if (tablero[f][c] === 0) return [f, c];
  }
  return null;
}

/** Cuenta soluciones hasta `limite` (para saber si hay una sola sin buscarlas todas). */
export function contarSoluciones(tablero: number[][], tamano: TamanoSudoku, limite = 2): number {
  const t = tablero.map((fila) => [...fila]);
  let cuenta = 0;
  const resolver = () => {
    if (cuenta >= limite) return;
    const vacia = primeraVacia(t);
    if (!vacia) {
      cuenta++;
      return;
    }
    const [f, c] = vacia;
    for (let n = 1; n <= tamano; n++) {
      if (cabe(t, f, c, n, tamano)) {
        t[f][c] = n;
        resolver();
        t[f][c] = 0;
      }
    }
  };
  resolver();
  return cuenta;
}

function llenar(t: number[][], tamano: TamanoSudoku, azar: Azar): boolean {
  const vacia = primeraVacia(t);
  if (!vacia) return true;
  const [f, c] = vacia;
  for (const n of barajar(Array.from({ length: tamano }, (_, i) => i + 1), azar)) {
    if (cabe(t, f, c, n, tamano)) {
      t[f][c] = n;
      if (llenar(t, tamano, azar)) return true;
      t[f][c] = 0;
    }
  }
  return false;
}

export function generarSudoku(tamano: TamanoSudoku, azar: Azar = Math.random): Sudoku {
  const solucion = Array.from({ length: tamano }, () => Array(tamano).fill(0) as number[]);
  llenar(solucion, tamano, azar);

  // Quita casillas en orden al azar mientras siga habiendo una sola solución.
  const inicial = solucion.map((fila) => [...fila]);
  let pistas = tamano * tamano;
  const casillas = barajar(Array.from({ length: tamano * tamano }, (_, i) => i), azar);
  for (const k of casillas) {
    if (pistas <= PISTAS[tamano]) break;
    const f = Math.floor(k / tamano);
    const c = k % tamano;
    const antes = inicial[f][c];
    inicial[f][c] = 0;
    if (contarSoluciones(inicial, tamano) !== 1) inicial[f][c] = antes;
    else pistas--;
  }
  return { tamano, ...cajaDe(tamano), inicial, solucion };
}
