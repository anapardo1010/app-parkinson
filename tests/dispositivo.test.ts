import * as Notifications from 'expo-notifications';
import { esDeOtraCuenta, fijarDestinatario, registrarDispositivo, soltarDispositivo, soltarPendiente } from '@/notifications/dispositivo';

/* Registro del celular para los avisos al acompañante (spec 015). */

jest.mock('react-native', () => ({ Platform: { OS: 'android' } }));
jest.mock('expo-constants', () => ({ __esModule: true, default: { expoConfig: { extra: { eas: { projectId: 'proyecto-1' } } } } }));
jest.mock('expo-notifications', () => ({
  getPermissionsAsync: jest.fn(),
  getExpoPushTokenAsync: jest.fn(),
  unregisterForNotificationsAsync: jest.fn(),
}));
const mockGuardado = new Map<string, string>();
jest.mock('@/data/nube/almacenamiento', () => ({
  almacenamiento: {
    getItem: async (k: string) => mockGuardado.get(k) ?? null,
    setItem: async (k: string, v: string) => void mockGuardado.set(k, v),
    removeItem: async (k: string) => void mockGuardado.delete(k),
  },
}));

const N = jest.mocked(Notifications);
const TOKEN = 'ExponentPushToken[abc]';

beforeEach(() => {
  jest.resetAllMocks();
  mockGuardado.clear();
  N.getPermissionsAsync.mockResolvedValue({ granted: true } as never);
  N.getExpoPushTokenAsync.mockResolvedValue({ type: 'expo', data: TOKEN });
});

const rpcBien = () => jest.fn(async () => ({ error: null }));

test('sin permiso de notificaciones no pide token ni llama a la nube', async () => {
  N.getPermissionsAsync.mockResolvedValue({ granted: false } as never);
  const rpc = rpcBien();
  expect(await registrarDispositivo(rpc, 'beto')).toBe('sin_permiso');
  expect(N.getExpoPushTokenAsync).not.toHaveBeenCalled();
  expect(rpc).not.toHaveBeenCalled();
});

test('con permiso registra el token con su plataforma y el proyecto de EAS', async () => {
  const rpc = rpcBien();
  expect(await registrarDispositivo(rpc, 'beto')).toBe('registrado');
  expect(N.getExpoPushTokenAsync).toHaveBeenCalledWith({ projectId: 'proyecto-1' });
  expect(rpc).toHaveBeenCalledWith('registrar_dispositivo', { token: TOKEN, plataforma: 'android' });
});

test('el mismo token de la misma cuenta no se vuelve a mandar en 24 horas, salvo que se pida', async () => {
  const rpc = rpcBien();
  await registrarDispositivo(rpc, 'beto');
  expect(await registrarDispositivo(rpc, 'beto')).toBe('igual');
  expect(await registrarDispositivo(rpc, 'beto', { forzar: true })).toBe('registrado');
  expect(rpc).toHaveBeenCalledTimes(2);
});

test('otra cuenta en el mismo celular sí lo registra', async () => {
  const rpc = rpcBien();
  await registrarDispositivo(rpc, 'fabio');
  expect(await registrarDispositivo(rpc, 'beto')).toBe('registrado');
  expect(rpc).toHaveBeenCalledTimes(2);
});

test('si la nube falla, se reintenta la próxima vez', async () => {
  const rpc = jest.fn(async (): Promise<{ error: unknown }> => ({ error: { message: 'sin red' } }));
  expect(await registrarDispositivo(rpc, 'beto')).toBe('fallo');
  rpc.mockResolvedValue({ error: null });
  expect(await registrarDispositivo(rpc, 'beto')).toBe('registrado');
});

test('sin Firebase configurado el token falla sin romper nada', async () => {
  N.getExpoPushTokenAsync.mockRejectedValue(new Error('Default FirebaseApp is not initialized'));
  expect(await registrarDispositivo(rpcBien(), 'beto')).toBe('fallo');
});

test('al cerrar sesión suelta el celular y lo olvida, aunque no haya internet', async () => {
  await registrarDispositivo(rpcBien(), 'beto');
  const rpc = jest.fn(async () => { throw new Error('sin red'); });
  await soltarDispositivo(rpc);
  expect(rpc).toHaveBeenCalledWith('soltar_dispositivo', { token: TOKEN });
  expect(N.unregisterForNotificationsAsync).toHaveBeenCalled();
  // Lo siguiente vuelve a registrar.
  expect(await registrarDispositivo(rpcBien(), 'beto')).toBe('registrado');
});

test('si no se pudo soltar sin internet, se reintenta después, ya sin sesión, con solo el token', async () => {
  await registrarDispositivo(rpcBien(), 'beto');
  await soltarDispositivo(jest.fn(async () => { throw new Error('sin red'); }));
  N.unregisterForNotificationsAsync.mockClear();
  const rpc = rpcBien();
  await soltarPendiente(rpc);
  expect(rpc).toHaveBeenCalledWith('soltar_token', { token: TOKEN });
  expect(N.unregisterForNotificationsAsync).toHaveBeenCalled();
  rpc.mockClear();
  await soltarPendiente(rpc);
  expect(rpc).not.toHaveBeenCalled();
});

test('con otra cuenta dentro se suelta el token viejo sin anular el del celular', async () => {
  await registrarDispositivo(rpcBien(), 'beto');
  await soltarDispositivo(jest.fn(async () => { throw new Error('sin red'); }));
  N.getExpoPushTokenAsync.mockResolvedValue({ type: 'expo', data: 'ExponentPushToken[nuevo]' });
  await registrarDispositivo(rpcBien(), 'fabio');
  N.unregisterForNotificationsAsync.mockClear();
  const rpc = rpcBien();
  await soltarPendiente(rpc, { anular: false });
  expect(rpc).toHaveBeenCalledWith('soltar_token', { token: TOKEN });
  expect(N.unregisterForNotificationsAsync).not.toHaveBeenCalled();
});

test('si la nube respondió al soltar, no queda nada pendiente', async () => {
  await registrarDispositivo(rpcBien(), 'beto');
  await soltarDispositivo(rpcBien());
  const rpc = rpcBien();
  await soltarPendiente(rpc);
  expect(rpc).not.toHaveBeenCalled();
});

test('si el reintento vuelve a fallar, queda para la siguiente vez', async () => {
  await registrarDispositivo(rpcBien(), 'beto');
  await soltarDispositivo(jest.fn(async () => ({ error: { message: 'sin red' } })));
  await soltarPendiente(jest.fn(async () => ({ error: { message: 'sin red' } })));
  const rpc = rpcBien();
  await soltarPendiente(rpc);
  expect(rpc).toHaveBeenCalledWith('soltar_token', { token: TOKEN });
});

test('si otra cuenta entra con el mismo celular, ya no se suelta (la nube se lo pasó a ella)', async () => {
  await registrarDispositivo(rpcBien(), 'beto');
  await soltarDispositivo(jest.fn(async () => { throw new Error('sin red'); }));
  await registrarDispositivo(rpcBien(), 'fabio');
  const rpc = rpcBien();
  await soltarPendiente(rpc);
  expect(rpc).not.toHaveBeenCalled();
});

test('soltar no espera más de unos segundos a la nube', async () => {
  jest.useFakeTimers();
  await registrarDispositivo(rpcBien(), 'beto');
  const rpc = jest.fn(() => new Promise<{ error: null }>(() => {}));
  const listo = soltarDispositivo(rpc);
  await jest.advanceTimersByTimeAsync(5000);
  await expect(listo).resolves.toBeUndefined();
  jest.useRealTimers();
});

test('un aviso de apoyo para otra cuenta no se muestra', () => {
  fijarDestinatario('beto');
  expect(esDeOtraCuenta({ tipo: 'aviso_apoyo', destino: 'beto' })).toBe(false);
  expect(esDeOtraCuenta({ tipo: 'aviso_apoyo', destino: 'fabio' })).toBe(true);
  expect(esDeOtraCuenta({ tipo: 'recordatorio' })).toBe(false);
  fijarDestinatario(null);
  expect(esDeOtraCuenta({ tipo: 'aviso_apoyo', destino: 'beto' })).toBe(true);
});
