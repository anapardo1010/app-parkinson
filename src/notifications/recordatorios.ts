import { Platform } from 'react-native';
import * as Notifications from 'expo-notifications';
import { estadoAvisos, pedirAvisos, pedirPuntualidad } from './permisos';

/**
 * Recordatorios locales de medicamento. Se programan en el propio celular, así que
 * funcionan sin internet. Por privacidad, la notificación NO muestra el nombre del medicamento.
 */

export const CATEGORIA_DOSIS = 'dosis';
export const ACCION_TOMADA = 'tomada';
export const ACCION_POSPONER = 'posponer';

/** Canales de Android: la persona puede cambiar el sonido de cada uno en los ajustes del celular. */
export const CANAL_DOSIS = 'recordatorios-medicamento';
export const CANAL_OFF = 'avisos-off';
/** Android no la retrasa si la persona permitió las alarmas; sin ese permiso, llega a una hora aproximada. */
const PUNTUAL = 'alarmClock' as const;
// eslint-disable-next-line import/namespace -- sí existe (lo confirma TypeScript); la regla no ve los enum del paquete
const ALTA = () => Notifications.AndroidImportance.HIGH;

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
  // Los canales van primero: sin ellos, Android 13+ no muestra la pregunta del permiso.
  await Notifications.setNotificationChannelAsync(CANAL_DOSIS, {
    name: 'Recordatorios de medicamento', importance: ALTA(), sound: 'default',
  });
  await Notifications.setNotificationChannelAsync(CANAL_OFF, {
    name: 'Avisos de off', importance: ALTA(), sound: 'default',
  });
  // Abren la app: con la app cerrada, una acción que no la abre se pierde y la toma no queda registrada.
  await Notifications.setNotificationCategoryAsync(CATEGORIA_DOSIS, [
    { identifier: ACCION_TOMADA, buttonTitle: 'Tomada', options: { opensAppToForeground: true } },
    { identifier: ACCION_POSPONER, buttonTitle: 'Recordarme en 15 minutos', options: { opensAppToForeground: true } },
  ]);
}

/**
 * Programa un recordatorio diario por cada hora distinta del tratamiento. Devuelve si quedó activo.
 * `puntualidad`: pedir también el permiso de alarmas. Se pide al final: si la persona no vuelve de los ajustes, ya
 * hay recordatorios, aunque sean aproximados.
 */
export async function programarRecordatorios(pacienteId: string, horas: string[], puntualidad = false): Promise<boolean> {
  if (!disponible || !(await pedirAvisos())) return false;
  await quitarRecordatorios(pacienteId);
  await programarHoras(pacienteId, horas);
  if (puntualidad && horas.length && (await pedirPuntualidad())) await programarHoras(pacienteId, horas);
  return true;
}

async function programarHoras(pacienteId: string, horas: string[], seguir = () => true) {
  for (const hora of Array.from(new Set(horas)).sort()) {
    if (!seguir()) return;
    const [h, m] = hora.split(':').map(Number);
    await Notifications.scheduleNotificationAsync({
      identifier: `dosis-${pacienteId}-${hora}`, // fijo: volver a programar reemplaza, nunca duplica
      content: {
        title: 'Hora de su medicamento',
        body: `Dosis de las ${hora} · Toque para registrarla`,
        categoryIdentifier: CATEGORIA_DOSIS,
        data: { pacienteId, hora },
      },
      trigger: { type: Notifications.SchedulableTriggerInputTypes.DAILY, hour: h, minute: m, channelId: CANAL_DOSIS, delivery: PUNTUAL },
    });
  }
}

const MINUTOS_POR_SONAR = 60;

/**
 * Vuelve a armar los recordatorios que ya existían. Algunos celulares borran las alarmas al cerrar la app a la fuerza
 * o al cambiar el permiso de alarmas. Se salta los de la última hora: uno atrasado podría estar por sonar, y
 * programarlo otra vez lo pasaría a mañana.
 */
export async function rearmarRecordatorios(ahora = new Date()) {
  if (!disponible) return;
  const minutoActual = ahora.getHours() * 60 + ahora.getMinutes();
  for (const n of await Notifications.getAllScheduledNotificationsAsync()) {
    const { pacienteId, hora } = (n.content.data ?? {}) as { pacienteId?: string; hora?: string };
    if (n.content.categoryIdentifier !== CATEGORIA_DOSIS || n.identifier.startsWith(PREFIJO_POSPUESTO) || !pacienteId || !hora) continue;
    const [h, m] = hora.split(':').map(Number);
    if ((minutoActual - (h * 60 + m) + 1440) % 1440 <= MINUTOS_POR_SONAR) continue;
    await programarHoras(pacienteId, [hora]);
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
 * celular del paciente se programan aunque no hubiera, y si falta el permiso, se le explica y se pide; en el del
 * acompañante, solo si ya los tenía activos. `seguir` se vuelve falso si la persona cierra la sesión.
 */
export async function actualizarRecordatorios(pacienteId: string, horas: string[], esPaciente: boolean, seguir: () => boolean) {
  if (!disponible) return;
  const { avisos } = await estadoAvisos();
  const pedir = !avisos && esPaciente && horas.length > 0;
  if (!(pedir ? await pedirAvisos() : avisos) || !seguir()) return;
  const anteriores = await programadosDe(pacienteId);
  if (!esPaciente && !anteriores.length) return;
  await quitarRecordatorios(pacienteId);
  await programarHoras(pacienteId, horas, seguir);
  // Celular nuevo: es la primera vez que hay recordatorios aquí.
  if (esPaciente && !anteriores.length && horas.length && seguir() && (await pedirPuntualidad())) await programarHoras(pacienteId, horas, seguir);
}

export async function posponer(contenido: Notifications.NotificationContent) {
  if (!disponible) return;
  await Notifications.scheduleNotificationAsync({
    identifier: `${PREFIJO_POSPUESTO}${Date.now()}`,
    content: { title: contenido.title ?? '', body: contenido.body ?? '', categoryIdentifier: CATEGORIA_DOSIS, data: contenido.data },
    trigger: { type: Notifications.SchedulableTriggerInputTypes.DATE, date: new Date(Date.now() + 15 * 60_000), channelId: CANAL_DOSIS, delivery: PUNTUAL },
  });
}

export const MINUTOS_PRUEBA = 3;

/** Un recordatorio de prueba, igual a los de verdad pero sin dosis que registrar. */
export async function programarPrueba(): Promise<boolean> {
  if (!disponible || !(await pedirAvisos())) return false;
  await Notifications.scheduleNotificationAsync({
    identifier: 'prueba',
    content: { title: 'Prueba de recordatorio', body: 'Así le avisará Tulipán a la hora de su medicamento.', data: { tipo: 'prueba' } },
    trigger: { type: Notifications.SchedulableTriggerInputTypes.DATE, date: new Date(Date.now() + MINUTOS_PRUEBA * 60_000), channelId: CANAL_DOSIS, delivery: PUNTUAL },
  });
  return true;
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
    trigger: { type: Notifications.SchedulableTriggerInputTypes.DATE, date: cuando, channelId: CANAL_OFF },
  });
  return true;
}

export const notificacionesDisponibles = disponible;
