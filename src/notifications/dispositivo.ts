import { Platform } from 'react-native';
import Constants from 'expo-constants';
import * as Notifications from 'expo-notifications';
import { almacenamiento } from '@/data/nube/almacenamiento';
import { TIPO_APOYO } from '../../supabase/functions/_compartido/avisos';

/**
 * El celular como destino de los avisos al acompañante (spec 015). Su token de Expo Push se guarda en la nube con
 * `registrar_dispositivo` (migración 0010). Nunca pide permiso: eso lo hace `pedirAvisosApoyo`.
 */

export type LlamarRpc = (fn: string, args: Record<string, unknown>) => PromiseLike<{ error: unknown }>;

const CLAVE = 'tulipan.celular';
/** Token que no se pudo soltar al cerrar sesión sin internet: se reintenta después (spec 015). */
const CLAVE_PENDIENTE = 'tulipan.celular.soltar';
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
  // La nube ya pasó este celular a esta cuenta: soltarlo ahora se lo quitaría a ella.
  if ((await almacenamiento.getItem(CLAVE_PENDIENTE)) === token) await almacenamiento.removeItem(CLAVE_PENDIENTE);
  return 'registrado';
}

/**
 * Al cerrar sesión: que este celular deje de recibir los avisos de esa cuenta. Sin internet no se puede avisar a la
 * nube; por eso también se anula el token en el celular: Expo lo reporta como inválido y la nube lo desactiva.
 */
export async function soltarDispositivo(rpc: LlamarRpc) {
  const antes = await leer();
  if (antes && !(await llamarConEspera(rpc, 'soltar_dispositivo', antes.token))) {
    // Sin internet: el celular seguiría mostrando en la pantalla bloqueada los avisos de esta cuenta. Se reintenta.
    await almacenamiento.setItem(CLAVE_PENDIENTE, antes.token);
  }
  await anularToken();
  await almacenamiento.removeItem(CLAVE);
}

/**
 * Reintenta soltar el celular de una sesión que se cerró sin internet. Funciona sin sesión (`soltar_token`, migración
 * 0010). Se llama mientras nadie ha entrado y, con `anular: false`, después de registrar el celular de quien entró.
 */
export async function soltarPendiente(rpc: LlamarRpc, { anular = true }: { anular?: boolean } = {}) {
  const token = await almacenamiento.getItem(CLAVE_PENDIENTE);
  if (!token) return;
  if (!(await llamarConEspera(rpc, 'soltar_token', token))) return;
  await almacenamiento.removeItem(CLAVE_PENDIENTE);
  // Con alguien dentro no: anularía el token con el que ese celular recibe sus propios avisos.
  if (anular) await anularToken();
}

/** Cierto si la nube respondió sin error antes de unos segundos. */
async function llamarConEspera(rpc: LlamarRpc, fn: string, token: string): Promise<boolean> {
  let reloj: ReturnType<typeof setTimeout> | undefined;
  const espera = new Promise<boolean>((listo) => { reloj = setTimeout(() => listo(false), ESPERA_SOLTAR_MS); });
  const llamada = (async () => rpc(fn, { token }))().then((r) => !r?.error, () => false);
  const bien = await Promise.race([llamada, espera]);
  clearTimeout(reloj);
  return bien;
}

/** Anula el token en el celular: Expo lo reporta como inválido y la nube lo desactiva. Sin red puede fallar. */
async function anularToken() {
  if (Platform.OS !== 'android' && Platform.OS !== 'ios') return;
  try {
    await Notifications.unregisterForNotificationsAsync();
  } catch {
    // se intenta otra vez con soltarPendiente
  }
}

/* Si alguien cerró sesión sin internet, el celular todavía puede recibir un aviso de esa cuenta: no se muestra. */

let destinatario: string | null = null;

export function fijarDestinatario(usuarioId: string | null) {
  destinatario = usuarioId;
}

export function esDeOtraCuenta(data: Record<string, unknown> | undefined | null): boolean {
  return data?.tipo === TIPO_APOYO && data.destino !== destinatario;
}
