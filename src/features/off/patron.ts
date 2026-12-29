import { aFecha, fechaHoraISO, minutosEntre } from '@/lib/fechas';

/**
 * Estado off (spec 009). Funciones puras: no tocan la base de datos.
 *
 *  - Un off empieza con un registro "off" y termina con el siguiente registro "on".
 *  - Para cada off se calcula cuántos minutos pasaron desde la última toma registrada antes de él.
 *  - El patrón es la mediana y el rango intercuartil de esos minutos.
 *
 * La app NO usa el patrón para sugerir cambios de dosis: solo lo muestra para llevarlo al neurólogo.
 */

export type EstadoMotor = 'off' | 'on';

export type CambioEstado = { id: string; estado: EstadoMotor; ocurridoEn: string }; // 'YYYY-MM-DDTHH:MM'

/** PROVISIONAL: lo define el neurólogo. Número de off registrados para mostrar el patrón. */
export const MINIMO_REGISTROS_PATRON = 5;

/** Un off que llega más de 6 horas después de la última toma no se relaciona con ella. */
export const MAXIMO_MINUTOS_DESDE_TOMA = 360;

/** PROVISIONAL: con cuántos minutos de anticipación se avisa que el off podría llegar. */
export const ANTICIPACION_MIN = 30;

/** El off activo, si el último cambio vigente es "off". Acepta los cambios en cualquier orden. */
export function offActivo(cambios: CambioEstado[]): CambioEstado | null {
  if (!cambios.length) return null;
  const ultimo = [...cambios].sort((a, b) => (a.ocurridoEn < b.ocurridoEn ? -1 : a.ocurridoEn > b.ocurridoEn ? 1 : 0)).pop()!;
  return ultimo.estado === 'off' ? ultimo : null;
}

/** Minutos entre la última toma anterior (o igual) al inicio del off y el off. Null si no hay toma cercana. */
export function minutosDesdeToma(inicioOff: string, tomas: string[]): number | null {
  let ultima: string | null = null;
  for (const t of tomas) {
    if (t <= inicioOff && (ultima === null || t > ultima)) ultima = t;
  }
  if (!ultima) return null;
  const minutos = minutosEntre(ultima, inicioOff);
  return minutos > MAXIMO_MINUTOS_DESDE_TOMA ? null : minutos;
}

export type PatronOff = {
  muestras: number;
  mediana: number;
  p25: number;
  p75: number;
  /** Minutos después de la toma de cada off, ordenados. */
  minutos: number[];
};

/** Percentil con interpolación lineal sobre una lista ya ordenada. */
export function percentil(ordenados: number[], p: number): number {
  if (!ordenados.length) return NaN;
  const pos = (ordenados.length - 1) * p;
  const abajo = Math.floor(pos);
  const arriba = Math.ceil(pos);
  return Math.round(ordenados[abajo] + (ordenados[arriba] - ordenados[abajo]) * (pos - abajo));
}

export function calcularPatron(iniciosOff: string[], tomas: string[]): PatronOff | null {
  const minutos = iniciosOff
    .map((o) => minutosDesdeToma(o, tomas))
    .filter((m): m is number => m !== null)
    .sort((a, b) => a - b);
  if (minutos.length < MINIMO_REGISTROS_PATRON) return null;
  return {
    muestras: minutos.length,
    mediana: percentil(minutos, 0.5),
    p25: percentil(minutos, 0.25),
    p75: percentil(minutos, 0.75),
    minutos,
  };
}

export type Anticipacion = {
  /** Hora en que suele llegar el off, según la última toma: 'YYYY-MM-DDTHH:MM'. */
  horaProbable: string;
  /** antes: todavía falta; cerca: dentro de la ventana de aviso. */
  momento: 'antes' | 'cerca';
};

/** Hacia qué hora podría llegar el siguiente off. Null si no hay patrón, toma o si ya pasó la ventana. */
export function anticiparOff(patron: PatronOff | null, ultimaToma: string | null, ahora: string): Anticipacion | null {
  if (!patron || !ultimaToma) return null;
  const transcurridos = minutosEntre(ultimaToma, ahora);
  if (transcurridos < 0 || transcurridos > Math.max(patron.p75, patron.mediana)) return null;
  return {
    horaProbable: sumarMinutos(ultimaToma, patron.mediana),
    momento: transcurridos >= patron.mediana - ANTICIPACION_MIN ? 'cerca' : 'antes',
  };
}

export function sumarMinutos(iso: string, minutos: number): string {
  return fechaHoraISO(new Date(aFecha(iso).getTime() + minutos * 60000));
}

/** 185 → "3 h 5 min"; 45 → "45 min"; 180 → "3 h". */
export function duracionLegible(minutos: number): string {
  const h = Math.floor(minutos / 60);
  const m = minutos % 60;
  if (!h) return `${m} min`;
  return m ? `${h} h ${m} min` : `${h} h`;
}
