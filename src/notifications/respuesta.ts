import type { NotificationResponse } from 'expo-notifications';
import type { Db } from '@/data/db/tipos';
import { asegurarDosis, ContextoUsuario, dosisEnRango, registrarToma } from '@/data/repositorio';
import { aFecha, fechaISO, sumarDias } from '@/lib/fechas';
import { TIPO_APOYO } from '../../supabase/functions/_compartido/avisos';
import { ACCION_POSPONER, ACCION_TOMADA, olvidarAviso, posponer } from './recordatorios';

/**
 * Si la notificación es un aviso de apoyo para quien está dentro y de alguien a quien acompaña, qué abrir (spec 015).
 * Uno de otra cuenta (cerró sesión sin internet) o de alguien que ya no acompaña no abre nada.
 */
export function avisoDeApoyo(
  data: Record<string, unknown> | null | undefined, contexto: ContextoUsuario | null,
): { avisoId: string; pacienteId: string } | null {
  if (!contexto || data?.tipo !== TIPO_APOYO || data.destino !== contexto.usuarioId) return null;
  const { avisoId, pacienteId } = data as { avisoId?: unknown; pacienteId?: unknown };
  if (typeof avisoId !== 'string' || typeof pacienteId !== 'string') return null;
  return contexto.pacientes.some((p) => p.pacienteId === pacienteId) ? { avisoId, pacienteId } : null;
}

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
): Promise<'registrada' | 'pospuesta' | 'sin_dosis' | 'abrir' | 'nada'> {
  if (!contexto) return 'nada';
  const { content, identifier } = r.notification.request;
  const { pacienteId, hora } = (content.data ?? {}) as { pacienteId?: string; hora?: string };
  const paciente = contexto.pacientes.find((p) => p.pacienteId === pacienteId);
  if (!paciente || !hora) return 'abrir';
  if (r.actionIdentifier === ACCION_POSPONER) {
    await olvidarAviso(identifier, content.data).catch(() => {});
    await posponer(content);
    return 'pospuesta';
  }
  if (r.actionIdentifier !== ACCION_TOMADA || !paciente.puedeRegistrar) return 'abrir';
  const dia = fechaDeLaDosis(aMomento(r.notification.date), hora);
  // Si la app llevaba días sin abrirse, la dosis de ese día todavía no existe en el celular.
  await asegurarDosis(db, paciente.pacienteId, aFecha(dia), 1, contexto.usuarioId);
  const dosis = (await dosisEnRango(db, contexto.usuarioId, paciente.pacienteId, dia, fechaISO(sumarDias(aFecha(dia), 1)))).filter((d) => d.programada.endsWith(hora));
  const pendientes = dosis.filter((d) => !d.estado);
  for (const d of pendientes) await registrarToma(db, contexto.usuarioId, d.id, 'tomada');
  if (!dosis.length) return 'sin_dosis';
  await olvidarAviso(identifier, content.data).catch(() => {});
  return pendientes.length ? 'registrada' : 'abrir';
}
