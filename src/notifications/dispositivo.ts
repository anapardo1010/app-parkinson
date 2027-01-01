import { Platform } from 'react-native';
import Constants from 'expo-constants';
import * as Notifications from 'expo-notifications';
import { almacenamiento } from '@/data/nube/almacenamiento';
import { TIPO_APOYO } from '../../supabase/functions/_compartido/avisos';

/**
 * El celular como destino de los avisos al acompañante (spec 015). Su token de Expo Push se guarda en la nube con
 * `registrar_dispositivo` (migración 0009). Nunca pide permiso: eso lo hace `pedirAvisosApoyo`.
 */

export type LlamarRpc = (fn: string, args: Record<string, unknown>) => PromiseLike<{ error: unknown }>;

const CLAVE = 'tulipan.celular';
/** Aunque nada cambie, se vuelve a mandar una vez al día: así la nube sabe que el celular sigue en uso. */
const VIGENTE_MS = 24 * 3600_000;
const ESPERA_SOLTAR_MS = 4000;

type Guardado = { token: string; usuarioId: string; en: number };

async function leer(): Promise<Guardado | null> {
  try {
    return JSON.parse((await almacenamiento.getItem(CLAVE)) ?? 'null') as Guardado | null;
  } catch {
    return null;
  }
}

export async function registrarDispositivo(
  rpc: LlamarRpc, usuarioId: string, { forzar = false }: { forzar?: boolean } = {},
): Promise<'registrado' | 'sin_permiso' | 'igual' | 'fallo'> {
  if (Platform.OS !== 'android' && Platform.OS !== 'ios') return 'sin_permiso';
  if (!(await Notifications.getPermissionsAsync()).granted) return 'sin_permiso';
  let token: string;
  try {
    const projectId = Constants.expoConfig?.extra?.eas?.projectId ?? Constants.easConfig?.projectId;
    token = (await Notifications.getExpoPushTokenAsync({ projectId })).data;
  } catch {
    return 'fallo'; // sin internet, o un APK sin Firebase: los recordatorios siguen funcionando
  }
  const antes = await leer();
  if (!forzar && antes?.token === token && antes.usuarioId === usuarioId && Date.now() - antes.en < VIGENTE_MS) return 'igual';
  try {
    const { error } = await rpc('registrar_dispositivo', { token, plataforma: Platform.OS });
    if (error) return 'fallo';
  } catch {
    return 'fallo';
  }
  await almacenamiento.setItem(CLAVE, JSON.stringify({ token, usuarioId, en: Date.now() } satisfies Guardado));
  return 'registrado';
}

/**
 * Al cerrar sesión: que este celular deje de recibir los avisos de esa cuenta. Sin internet no se puede avisar a la
 * nube; por eso también se anula el token en el celular: Expo lo reporta como inválido y la nube lo desactiva.
 */
export async function soltarDispositivo(rpc: LlamarRpc) {
  const antes = await leer();
  if (antes) {
    let reloj: ReturnType<typeof setTimeout> | undefined;
    const espera = new Promise((listo) => { reloj = setTimeout(listo, ESPERA_SOLTAR_MS); });
    const aviso = (async () => rpc('soltar_dispositivo', { token: antes.token }))().then(() => {}, () => {});
    await Promise.race([aviso, espera]);
    clearTimeout(reloj);
  }
  if (Platform.OS === 'android' || Platform.OS === 'ios') {
    try {
      await Notifications.unregisterForNotificationsAsync();
    } catch {
      // sin red: el token viejo lo desactiva la nube cuando Expo lo rechace o cuando otra cuenta lo registre
    }
  }
  await almacenamiento.removeItem(CLAVE);
}

/* Si alguien cerró sesión sin internet, el celular todavía puede recibir un aviso de esa cuenta: no se muestra. */

let destinatario: string | null = null;

export function fijarDestinatario(usuarioId: string | null) {
  destinatario = usuarioId;
}

export function esDeOtraCuenta(data: Record<string, unknown> | undefined | null): boolean {
  return data?.tipo === TIPO_APOYO && data.destino !== destinatario;
}
