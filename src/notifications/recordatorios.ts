import { Platform } from 'react-native';
import * as Notifications from 'expo-notifications';
import { CANAL_APOYO } from '../../supabase/functions/_compartido/avisos';
import { esDeOtraCuenta } from './dispositivo';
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
/** Avisos de apoyo al acompañante (spec 015). Canal nuevo: Android no deja cambiar el sonido de un canal ya creado. */
export { CANAL_APOYO };
/** Sonido propio, distinto del de los recordatorios (provisional). Se agrega al APK con el plugin de expo-notifications. */
export const SONIDO_APOYO = 'apoyo.wav';
/** Android no la retrasa si la persona permitió las alarmas; sin ese permiso, llega a una hora aproximada. */
const PUNTUAL = 'alarmClock' as const;
// eslint-disable-next-line import/namespace -- sí existe (lo confirma TypeScript); la regla no ve los enum del paquete
const ALTA = () => Notifications.AndroidImportance.HIGH;

const disponible = Platform.OS !== 'web';

export async function configurarNotificaciones() {
  if (!disponible) return;
  Notifications.setNotificationHandler({
    // Un aviso de apoyo de una cuenta que ya salió de este celular no se muestra (spec 015).
    handleNotification: async (n) => {
      const mostrar = !esDeOtraCuenta(n.request.content.data);
      return { shouldShowBanner: mostrar, shouldShowList: mostrar, shouldPlaySound: mostrar, shouldSetBadge: false };
    },
  });
  // Sin `sound` usan el sonido de notificaciones del celular.
  // Los canales van primero: sin ellos, Android 13+ no muestra la pregunta del permiso.
  await Notifications.setNotificationChannelAsync(CANAL_DOSIS, {
    name: 'Recordatorios de medicamento', importance: ALTA(),
  });
  await Notifications.setNotificationChannelAsync(CANAL_OFF, {
    name: 'Avisos de off', importance: ALTA(),
  });
  await Notifications.setNotificationChannelAsync(CANAL_APOYO, {
    name: 'Avisos de su familiar', description: 'Para estar al pendiente de la persona que acompaña',
    importance: ALTA(), sound: SONIDO_APOYO, vibrationPattern: [0, 500, 250, 500],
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

/** Si hay recordatorios diarios de esta persona en este celular. */
export async function hayRecordatorios(pacienteId: string): Promise<boolean> {
  return disponible && (await programadosDe(pacienteId)).length > 0;
}

/**
 * Pone al día los recordatorios cuando los horarios cambiaron desde otro celular o es un celular nuevo (spec 005c). En el
 * celular del paciente se programan aunque no hubiera; en el del acompañante, solo si ya los tenía activos. `seguir` se
 * vuelve falso si la persona cierra la sesión. Nunca pregunta nada, para no detener la sincronización: devuelve si
 * falta pedir permisos, y entonces se llama a `ofrecerRecordatorios`.
 */
export async function actualizarRecordatorios(pacienteId: string, horas: string[], esPaciente: boolean, seguir: () => boolean): Promise<boolean> {
  if (!disponible) return false;
  const { avisos, aTiempo } = await estadoAvisos();
  if (!avisos) return esPaciente && horas.length > 0;
  const habia = await hayRecordatorios(pacienteId);
  if (!seguir() || (!esPaciente && !habia)) return false;
  await quitarRecordatorios(pacienteId);
  await programarHoras(pacienteId, horas, seguir);
  return esPaciente && !habia && !aTiempo && horas.length > 0; // celular nuevo: falta pedir que suenen a tiempo
}

/** Explica, pide los permisos que falten y programa. Puede tardar lo que tarde la persona en contestar. */
export async function ofrecerRecordatorios(pacienteId: string, horas: string[], seguir: () => boolean) {
  if (!disponible || !(await pedirAvisos()) || !seguir()) return;
  await programarHoras(pacienteId, horas, seguir);
  if ((await pedirPuntualidad()) && seguir()) await programarHoras(pacienteId, horas, seguir);
}

const idPospuesto = (data: Notifications.NotificationContent['data']) => `${PREFIJO_POSPUESTO}${data?.pacienteId}-${data?.hora}`;

/** Al registrar la toma: que no quede el aviso en pantalla ni vuelva a sonar el pospuesto. Verlo invitaría a tomarla dos veces. */
export async function olvidarAviso(identificador: string, data: Notifications.NotificationContent['data']) {
  if (!disponible) return;
  await Notifications.dismissNotificationAsync(identificador);
  await Notifications.cancelScheduledNotificationAsync(idPospuesto(data));
}

/** Al cerrar la sesión: nada sigue sonando ni queda a la vista. */
export async function quitarTodo() {
  if (!disponible) return;
  await Notifications.cancelAllScheduledNotificationsAsync();
  await Notifications.dismissAllNotificationsAsync();
}

export async function posponer(contenido: Notifications.NotificationContent) {
  if (!disponible) return;
  await Notifications.scheduleNotificationAsync({
    identifier: idPospuesto(contenido.data), // fijo: tocarlo dos veces no deja dos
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
