import { fechaISO } from '@/lib/fechas';

/** Momento actual en SQL, en hora local. */
export const AHORA_SQL = "strftime('%Y-%m-%dT%H:%M:%S', 'now', 'localtime')";

/* ============ Utilidades ============ */

/** Fecha y hora local sin zona: 'YYYY-MM-DDTHH:MM'. */
export function localAhora() {
  const d = new Date();
  const dos = (n: number) => String(n).padStart(2, '0');
  return `${fechaISO(d)}T${dos(d.getHours())}:${dos(d.getMinutes())}`;
}
