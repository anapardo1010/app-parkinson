import type { DosisDetalle } from '@/data/repositorio/dosis';
import type { Cita, Tratamiento } from '@/data/repositorio/tratamiento';
import type { PatronOff } from '@/features/off/patron';
import { aFecha, fechaISO, sumarDias } from '@/lib/fechas';

/**
 * Resumen para la consulta (spec 006). Funciones puras: no tocan la base de datos.
 * Solo cuenta lo registrado, con su contexto. Nunca interpreta: nada de "va mejor", "está mal" ni semáforos.
 */

export type OpcionPeriodo = 'semana' | 'mes' | 'cita';

/** 'YYYY-MM-DD'. `hasta` es mañana y no se incluye. */
export type Periodo = { opcion: OpcionPeriodo; desde: string; hasta: string };

const DIAS: Record<'semana' | 'mes', number> = { semana: 7, mes: 30 };

/** "Desde mi última cita" si hay una; si no, los últimos 30 días. */
export const periodoInicial = (ultimaCita: string | null): OpcionPeriodo => (ultimaCita ? 'cita' : 'mes');

export function periodoDe(opcion: OpcionPeriodo, ultimaCita: string | null, hoy: Date): Periodo {
  const hasta = fechaISO(sumarDias(hoy, 1));
  if (opcion === 'cita' && ultimaCita) return { opcion, desde: fechaISO(aFecha(ultimaCita)), hasta };
  const dias = DIAS[opcion === 'semana' ? 'semana' : 'mes'];
  return { opcion, desde: fechaISO(sumarDias(hoy, -(dias - 1))), hasta };
}

export type AplicacionEscala = { codigo: string; puntaje: number | null; completadoEn: string };

export type DatosResumen = {
  paciente: string;
  periodo: Periodo;
  /** Fecha y hora de la cita más reciente de un día anterior a hoy. */
  ultimaCita: string | null;
  tratamiento: Tratamiento[];
  dosis: DosisDetalle[];
  /** Inicio de cada off del periodo ('YYYY-MM-DDTHH:MM'). */
  offs: string[];
  patron: PatronOff | null;
  animo: { fecha: string; valor: number }[];
  escalas: AplicacionEscala[];
  proximaCita: Cita | null;
  nota: string | null;
};
