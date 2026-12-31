import { Platform } from 'react-native';
import * as Notifications from 'expo-notifications';

/**
 * Recordatorios locales de medicamento. Se programan en el propio celular, así que
 * funcionan sin internet. Por privacidad, la notificación NO muestra el nombre del medicamento.
 */

export const CATEGORIA_DOSIS = 'dosis';
export const ACCION_TOMADA = 'tomada';
export const ACCION_POSPONER = 'posponer';

const disponible = Platform.OS !== 'web';

export async function configurarNotificaciones() {
  if (!disponible) return;
  Notifications.setNotificationHandler({
    handleNotification: async () => ({
      shouldShowBanner: true,
      shouldShowList: true,
      shouldPlaySound: true,
      shouldSetBadge: false,
    }),
  });
  await Notifications.setNotificationCategoryAsync(CATEGORIA_DOSIS, [
    { identifier: ACCION_TOMADA, buttonTitle: 'Tomada', options: { opensAppToForeground: false } },
    { identifier: ACCION_POSPONER, buttonTitle: 'Recordarme en 15 minutos', options: { opensAppToForeground: false } },
  ]);
}

/** Programa un recordatorio diario por cada hora distinta del tratamiento. Devuelve si quedó activo. */
export async function programarRecordatorios(pacienteId: string, horas: string[]): Promise<boolean> {
  if (!disponible) return false;
  const permiso = await Notifications.requestPermissionsAsync();
  if (!permiso.granted) return false;
  await Notifications.cancelAllScheduledNotificationsAsync();
  await programarHoras(pacienteId, horas);
  return true;
}

async function programarHoras(pacienteId: string, horas: string[], seguir = () => true) {
  for (const hora of Array.from(new Set(horas)).sort()) {
    if (!seguir()) return;
    const [h, m] = hora.split(':').map(Number);
    await Notifications.scheduleNotificationAsync({
      content: {
        title: 'Hora de su medicamento',
        body: `Dosis de las ${hora} · Toque para registrarla`,
        categoryIdentifier: CATEGORIA_DOSIS,
        data: { pacienteId, hora },
      },
      trigger: { type: Notifications.SchedulableTriggerInputTypes.DAILY, hour: h, minute: m },
    });
  }
}

const PREFIJO_POSPUESTO = 'pospuesto-';

/** Recordatorios diarios de una persona ya programados en este celular (sin contar los pospuestos). */
async function programadosDe(pacienteId: string) {
  const todos = await Notifications.getAllScheduledNotificationsAsync();
  return todos.filter(
    (n) => n.content.categoryIdentifier === CATEGORIA_DOSIS && n.content.data?.pacienteId === pacienteId && !n.identifier.startsWith(PREFIJO_POSPUESTO),
  );
}

/** Quita los recordatorios de una persona a quien ya no se acompaña. */
export async function quitarRecordatorios(pacienteId: string) {
  if (!disponible) return;
  for (const n of await programadosDe(pacienteId)) await Notifications.cancelScheduledNotificationAsync(n.identifier);
}

/**
 * Pone al día los recordatorios cuando los horarios cambiaron desde otro celular o es un celular nuevo (spec 005c). En el
 * celular del paciente se programan aunque no hubiera, y si nunca se le preguntó, se pide permiso; en el del
 * acompañante, solo si ya los tenía activos. `seguir` se vuelve falso si la persona cierra la sesión.
 */
export async function actualizarRecordatorios(pacienteId: string, horas: string[], esPaciente: boolean, seguir: () => boolean) {
  if (!disponible) return;
  let permiso = await Notifications.getPermissionsAsync();
  if (!permiso.granted && esPaciente && horas.length && permiso.canAskAgain) permiso = await Notifications.requestPermissionsAsync();
  if (!permiso.granted || !seguir()) return;
  if (!esPaciente && !(await programadosDe(pacienteId)).length) return;
  await quitarRecordatorios(pacienteId);
  await programarHoras(pacienteId, horas, seguir);
}

export async function posponer(contenido: Notifications.NotificationContent) {
  if (!disponible) return;
  await Notifications.scheduleNotificationAsync({
    identifier: `${PREFIJO_POSPUESTO}${Date.now()}`,
    content: { title: contenido.title ?? '', body: contenido.body ?? '', categoryIdentifier: CATEGORIA_DOSIS, data: contenido.data },
    trigger: { type: Notifications.SchedulableTriggerInputTypes.TIME_INTERVAL, seconds: 15 * 60 },
  });
}

const ID_AVISO_OFF = 'aviso-off';

/**
 * Aviso anticipado de off (spec 009): un solo aviso local a la hora indicada. Reemplaza al anterior.
 * No pide permiso: solo se programa si el paciente ya permitió las notificaciones.
 * Por privacidad, no menciona el medicamento ni la enfermedad.
 */
export async function programarAvisoOff(cuando: Date): Promise<boolean> {
  if (!disponible) return false;
  const permiso = await Notifications.getPermissionsAsync();
  if (!permiso.granted) return false;
  await Notifications.cancelScheduledNotificationAsync(ID_AVISO_OFF).catch(() => {});
  if (cuando.getTime() <= Date.now()) return false;
  await Notifications.scheduleNotificationAsync({
    identifier: ID_AVISO_OFF,
    content: {
      title: 'Un momento para usted',
      body: 'Es buena hora para buscar un lugar seguro y cómodo.',
      data: { tipo: 'aviso_off' },
    },
    trigger: { type: Notifications.SchedulableTriggerInputTypes.DATE, date: cuando },
  });
  return true;
}

export const notificacionesDisponibles = disponible;
