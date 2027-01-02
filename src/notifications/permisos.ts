import { Platform } from 'react-native';
import * as Notifications from 'expo-notifications';
import { preguntar } from '@/lib/avisar';

/**
 * Permisos de los recordatorios (spec 018a). Siempre se explica antes de que el celular pregunte: si la persona dice
 * que no a la pregunta del celular dos veces, Android ya no deja volver a preguntar.
 */

const disponible = Platform.OS !== 'web';

export type EstadoAvisos = {
  /** El celular deja mostrar notificaciones. */
  avisos: boolean;
  /** El celular deja usar alarmas: los recordatorios suenan a su hora. Sin esto pueden tardar una hora o más. */
  aTiempo: boolean;
  /** El celular todavía deja preguntar; si no, solo se cambia en sus ajustes. */
  puedePreguntar: boolean;
};

export async function estadoAvisos(): Promise<EstadoAvisos> {
  if (!disponible) return { avisos: false, aTiempo: false, puedePreguntar: false };
  const [avisos, alarmas] = await Promise.all([Notifications.getPermissionsAsync(), Notifications.getExactAlarmPermissionsAsync()]);
  return { avisos: avisos.granted, aTiempo: alarmas.granted, puedePreguntar: avisos.canAskAgain };
}

/** Pide permiso para mostrar notificaciones, con una explicación antes. Devuelve si está concedido. */
export async function pedirAvisos(): Promise<boolean> {
  if (!disponible) return false;
  const permiso = await Notifications.getPermissionsAsync();
  if (permiso.granted) return true;
  if (!permiso.canAskAgain) return false;
  const acepta = await preguntar(
    'Recordatorios de medicamento',
    'Tulipán puede avisarle a la hora de cada medicamento. El aviso no dice cuál es.\n\nSu celular le va a preguntar. Toque "Permitir".',
    'Continuar', 'Ahora no',
  );
  return acepta && (await Notifications.requestPermissionsAsync()).granted;
}

/**
 * Para quien acompaña (spec 015): que el celular suene cuando la persona registre un off. Se pregunta una sola vez;
 * devuelve si quedó concedido.
 */
export async function pedirAvisosApoyo(nombre: string): Promise<boolean> {
  if (!disponible) return false;
  const permiso = await Notifications.getPermissionsAsync();
  if (permiso.granted) return true;
  if (!permiso.canAskAgain) return false;
  const acepta = await preguntar(
    `Avisos de ${nombre}`,
    `Tulipán puede avisarle cuando ${nombre} registre que está en off, para que esté al pendiente, aunque su celular esté bloqueado.\n\nSu celular le va a preguntar. Toque "Permitir".`,
    'Continuar', 'Ahora no',
  );
  return acepta && (await Notifications.requestPermissionsAsync()).granted;
}

/** Pide que los avisos suenen a su hora (alarma exacta de Android 12+). Cierto solo si se acaba de conceder. */
export async function pedirPuntualidad(): Promise<boolean> {
  if (!disponible) return false;
  const permiso = await Notifications.getExactAlarmPermissionsAsync();
  if (permiso.granted || !permiso.canAskAgain) return false;
  const acepta = await preguntar(
    'Que suenen a tiempo',
    'Su celular puede retrasar los recordatorios para ahorrar batería.\n\nEn la pantalla que sigue, active el permiso de alarmas para Tulipán. Después regrese aquí.',
    'Abrir ajustes', 'Ahora no',
  );
  if (!acepta) return false;
  try {
    return (await Notifications.requestExactAlarmPermissionsAsync()).granted;
  } catch {
    return false; // algunos celulares no tienen esa pantalla: los avisos quedan aproximados
  }
}
