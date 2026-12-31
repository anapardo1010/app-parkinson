import type { NotificationResponse } from 'expo-notifications';
import type { Db } from '@/data/db/tipos';
import { ContextoUsuario, dosisEnRango, registrarToma } from '@/data/repositorio';
import { aFecha, fechaISO, sumarDias } from '@/lib/fechas';
import { ACCION_POSPONER, ACCION_TOMADA, posponer } from './recordatorios';

/** Día de la dosis de un aviso. Si sonó a una hora menor que la suya, es que pasó la medianoche: era la de ayer. */
export function fechaDeLaDosis(momento: Date, hora: string): string {
  const [h, m] = hora.split(':').map(Number);
  const antes = momento.getHours() * 60 + momento.getMinutes() < h * 60 + m;
  return fechaISO(antes ? sumarDias(momento, -1) : momento);
}

/** iOS manda la fecha en segundos y Android en milisegundos. */
const aMomento = (fecha: number) => new Date(fecha < 1e12 ? fecha * 1000 : fecha);

/**
 * Atiende lo que la persona tocó en la notificación (spec 018a). Solo registra si hay sesión y puede registrar; el
 * repositorio vuelve a verificar el permiso.
 */
export async function atenderRespuesta(
  db: Db, contexto: ContextoUsuario | null, r: NotificationResponse,
): Promise<'registrada' | 'pospuesta' | 'abrir' | 'nada'> {
  if (!contexto) return 'nada';
  const { content } = r.notification.request;
  const { pacienteId, hora } = (content.data ?? {}) as { pacienteId?: string; hora?: string };
  const paciente = contexto.pacientes.find((p) => p.pacienteId === pacienteId);
  if (!paciente || !hora) return 'abrir';
  if (r.actionIdentifier === ACCION_POSPONER) {
    await posponer(content);
    return 'pospuesta';
  }
  if (r.actionIdentifier !== ACCION_TOMADA || !paciente.puedeRegistrar) return 'abrir';
  const dia = fechaDeLaDosis(aMomento(r.notification.date), hora);
  const dosis = await dosisEnRango(db, contexto.usuarioId, paciente.pacienteId, dia, fechaISO(sumarDias(aFecha(dia), 1)));
  const pendientes = dosis.filter((d) => d.programada.endsWith(hora) && !d.estado);
  for (const d of pendientes) await registrarToma(db, contexto.usuarioId, d.id, 'tomada');
  return pendientes.length ? 'registrada' : 'abrir';
}
