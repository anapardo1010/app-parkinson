import * as Notifications from 'expo-notifications';
import { preguntar } from '@/lib/avisar';
import { fijarDestinatario } from '@/notifications/dispositivo';
import { pedirAvisos, pedirAvisosApoyo } from '@/notifications/permisos';
import {
  actualizarRecordatorios, CANAL_APOYO, CANAL_DOSIS, CANAL_OFF, CATEGORIA_DOSIS, configurarNotificaciones, hayRecordatorios, ofrecerRecordatorios, olvidarAviso, posponer, programarAvisoOff,
  programarPrueba, programarRecordatorios, rearmarRecordatorios,
} from '@/notifications/recordatorios';

jest.mock('expo-notifications', () => ({
  AndroidImportance: { HIGH: 6 },
  SchedulableTriggerInputTypes: { DAILY: 'daily', DATE: 'date' },
  setNotificationHandler: jest.fn(),
  setNotificationCategoryAsync: jest.fn(),
  setNotificationChannelAsync: jest.fn(),
  getPermissionsAsync: jest.fn(),
  requestPermissionsAsync: jest.fn(),
  getExactAlarmPermissionsAsync: jest.fn(),
  requestExactAlarmPermissionsAsync: jest.fn(),
  scheduleNotificationAsync: jest.fn(),
  cancelScheduledNotificationAsync: jest.fn(),
  dismissNotificationAsync: jest.fn(),
  getAllScheduledNotificationsAsync: jest.fn(),
}));
jest.mock('@/lib/avisar', () => ({ avisar: jest.fn(), preguntar: jest.fn() }));

const N = jest.mocked(Notifications);
const pregunta = jest.mocked(preguntar);
type Programada = { identifier: string; content: { data?: Record<string, unknown>; categoryIdentifier?: string }; trigger: Record<string, unknown> };
let programadas: Map<string, Programada>;

const si = { granted: true, canAskAgain: true } as never;
const no = { granted: false, canAskAgain: true } as never;
const nunca = { granted: false, canAskAgain: false } as never;

beforeEach(() => {
  jest.resetAllMocks();
  programadas = new Map();
  N.scheduleNotificationAsync.mockImplementation(async (n) => {
    const id = n.identifier ?? `azar-${programadas.size}`;
    programadas.set(id, { ...n, identifier: id } as never);
    return id;
  });
  N.cancelScheduledNotificationAsync.mockImplementation(async (id) => void programadas.delete(id));
  N.getAllScheduledNotificationsAsync.mockImplementation(async () => [...programadas.values()] as never);
  N.getPermissionsAsync.mockResolvedValue(si);
  N.getExactAlarmPermissionsAsync.mockResolvedValue(si);
  pregunta.mockResolvedValue(true);
});

describe('canales de Android (spec 018a)', () => {
  it('hay uno para los medicamentos y otro para el off, con importancia alta', async () => {
    await configurarNotificaciones();
    expect(N.setNotificationChannelAsync).toHaveBeenCalledWith(CANAL_DOSIS, expect.objectContaining({ name: 'Recordatorios de medicamento', importance: 6 }));
    expect(N.setNotificationChannelAsync).toHaveBeenCalledWith(CANAL_OFF, expect.objectContaining({ importance: 6 }));
  });

  it('los avisos de apoyo tienen su propio canal con su propio sonido, sin decir "off" (spec 015)', async () => {
    await configurarNotificaciones();
    const canal = N.setNotificationChannelAsync.mock.calls.find(([id]) => id === CANAL_APOYO)?.[1];
    expect(canal).toEqual(expect.objectContaining({ importance: 6, sound: 'apoyo.wav' }));
    expect(`${canal?.name} ${canal?.description}`.toLowerCase()).not.toMatch(/\boff\b|parkinson|apoyo|ayuda/);
  });

  it('no muestra un aviso de apoyo de una cuenta que ya salió de este celular (spec 015)', async () => {
    await configurarNotificaciones();
    const { handleNotification } = N.setNotificationHandler.mock.calls[0][0]!;
    const aviso = (destino: string) => ({ request: { content: { data: { tipo: 'aviso_apoyo', destino } } } }) as never;
    fijarDestinatario('beto');
    expect(await handleNotification(aviso('beto'))).toEqual(expect.objectContaining({ shouldShowBanner: true, shouldPlaySound: true }));
    expect(await handleNotification(aviso('fabio'))).toEqual(expect.objectContaining({ shouldShowBanner: false, shouldShowList: false, shouldPlaySound: false }));
    fijarDestinatario(null);
  });

  it('las acciones abren la app: con la app cerrada, de otro modo la toma se pierde', async () => {
    await configurarNotificaciones();
    const acciones = N.setNotificationCategoryAsync.mock.calls[0][1];
    expect(acciones.map((a) => a.options?.opensAppToForeground)).toEqual([true, true]);
  });
});

describe('programar recordatorios', () => {
  it('uno por hora distinta, puntual, en su canal y sin nombrar el medicamento', async () => {
    expect(await programarRecordatorios('p1', ['20:00', '08:00', '08:00'])).toBe(true);
    expect([...programadas.values()].map((n) => n.trigger)).toEqual([
      { type: 'daily', hour: 8, minute: 0, channelId: CANAL_DOSIS, delivery: 'alarmClock' },
      { type: 'daily', hour: 20, minute: 0, channelId: CANAL_DOSIS, delivery: 'alarmClock' },
    ]);
  });

  it('programar dos veces, aun a la vez, no deja recordatorios dobles', async () => {
    await Promise.all([programarRecordatorios('p1', ['08:00']), actualizarRecordatorios('p1', ['08:00'], true, () => true)]);
    expect(programadas.size).toBe(1);
  });

  it('cambiar los horarios de una persona conserva los de otra y los pospuestos', async () => {
    await programarRecordatorios('p1', ['08:00']);
    await programarRecordatorios('p2', ['10:00']);
    await posponer({ title: 'Hora de su medicamento', body: '', data: { pacienteId: 'p1', hora: '08:00' } } as never);
    await programarRecordatorios('p1', ['12:00']);
    expect([...programadas.values()].filter((n) => n.trigger.type === 'daily').map((n) => n.trigger.hour).sort()).toEqual([10, 12]);
    expect([...programadas.values()].filter((n) => n.trigger.type === 'date')).toHaveLength(1);
  });

  it('posponer es puntual y usa el canal de medicamentos', async () => {
    const antes = Date.now();
    await posponer({ title: 't', body: 'b', data: {} } as never);
    const [{ trigger }] = [...programadas.values()];
    expect(trigger).toMatchObject({ type: 'date', channelId: CANAL_DOSIS, delivery: 'alarmClock' });
    expect((trigger.date as Date).getTime()).toBeGreaterThanOrEqual(antes + 15 * 60_000);
  });

  it('posponer dos veces deja uno solo, y registrar la toma lo quita', async () => {
    const contenido = { title: 't', body: 'b', data: { pacienteId: 'p1', hora: '08:00' } } as never;
    await posponer(contenido);
    await posponer(contenido);
    expect(programadas.size).toBe(1);
    await olvidarAviso('dosis-p1-08:00', { pacienteId: 'p1', hora: '08:00' });
    expect(programadas.size).toBe(0);
    expect(N.dismissNotificationAsync).toHaveBeenCalledWith('dosis-p1-08:00');
  });

  it('el aviso de off usa su propio canal', async () => {
    await programarAvisoOff(new Date(Date.now() + 60_000));
    expect(programadas.get('aviso-off')?.trigger.channelId).toBe(CANAL_OFF);
  });

  it('la prueba suena en 3 minutos y no lleva botones de dosis', async () => {
    const antes = Date.now();
    expect(await programarPrueba()).toBe(true);
    const [n] = [...programadas.values()];
    expect(n.trigger).toMatchObject({ channelId: CANAL_DOSIS, delivery: 'alarmClock' });
    expect(Math.round(((n.trigger.date as Date).getTime() - antes) / 60_000)).toBe(3);
    expect(n.content.categoryIdentifier).not.toBe(CATEGORIA_DOSIS);
  });
});

describe('permisos', () => {
  it('explica antes de que el celular pregunte', async () => {
    N.getPermissionsAsync.mockResolvedValue(no);
    N.requestPermissionsAsync.mockResolvedValue(si);
    expect(await pedirAvisos()).toBe(true);
    expect(pregunta.mock.invocationCallOrder[0]).toBeLessThan(N.requestPermissionsAsync.mock.invocationCallOrder[0]);
  });

  it('"Ahora no" no gasta el permiso del celular', async () => {
    N.getPermissionsAsync.mockResolvedValue(no);
    pregunta.mockResolvedValue(false);
    expect(await programarRecordatorios('p1', ['08:00'])).toBe(false);
    expect(N.requestPermissionsAsync).not.toHaveBeenCalled();
    expect(programadas.size).toBe(0);
  });

  it('al acompañante se le explica para qué son los avisos de apoyo, sin hablar de medicamentos (spec 015)', async () => {
    N.getPermissionsAsync.mockResolvedValue(no);
    N.requestPermissionsAsync.mockResolvedValue(si);
    expect(await pedirAvisosApoyo('María')).toBe(true);
    const [titulo, texto] = pregunta.mock.calls[0];
    expect(`${titulo} ${texto}`).toContain('María registre que está en off');
    expect(`${titulo} ${texto}`).toContain('al pendiente');
    expect(`${titulo} ${texto}`.toLowerCase()).not.toMatch(/medicamento|parkinson|necesit|ayuda/);
  });

  it('"Ahora no" al aviso de apoyo tampoco gasta el permiso', async () => {
    N.getPermissionsAsync.mockResolvedValue(no);
    pregunta.mockResolvedValue(false);
    expect(await pedirAvisosApoyo('María')).toBe(false);
    expect(N.requestPermissionsAsync).not.toHaveBeenCalled();
  });

  it('si el celular ya no deja preguntar, no se insiste', async () => {
    N.getPermissionsAsync.mockResolvedValue(nunca);
    expect(await pedirAvisos()).toBe(false);
    expect(pregunta).not.toHaveBeenCalled();
  });

  it('un celular nuevo también recibe la explicación al bajar sus horarios', async () => {
    N.getPermissionsAsync.mockResolvedValue(no);
    N.requestPermissionsAsync.mockResolvedValue(si);
    // La sincronización no pregunta: solo dice que falta.
    expect(await actualizarRecordatorios('p1', ['08:00'], true, () => true)).toBe(true);
    expect(pregunta).not.toHaveBeenCalled();
    await ofrecerRecordatorios('p1', ['08:00'], () => true);
    expect(pregunta).toHaveBeenCalled();
    expect(programadas.size).toBe(1);
  });

  it('si cierra la sesión mientras se le pregunta, no se programa nada', async () => {
    N.getPermissionsAsync.mockResolvedValue(no);
    N.requestPermissionsAsync.mockResolvedValue(si);
    await ofrecerRecordatorios('p1', ['08:00'], () => false);
    expect(programadas.size).toBe(0);
  });

  it('al acompañante no se le pregunta ni se le programa si no los tenía', async () => {
    N.getPermissionsAsync.mockResolvedValue(no);
    expect(await actualizarRecordatorios('p1', ['08:00'], false, () => true)).toBe(false);
    N.getPermissionsAsync.mockResolvedValue(si);
    expect(await actualizarRecordatorios('p1', ['08:00'], false, () => true)).toBe(false);
    expect(await hayRecordatorios('p1')).toBe(false);
  });

  it('la puntualidad se pide cuando ya hay recordatorios, y al concederla se vuelven a programar', async () => {
    N.getExactAlarmPermissionsAsync.mockResolvedValue(no);
    let alPedir = 0;
    N.requestExactAlarmPermissionsAsync.mockImplementation(async () => { alPedir = programadas.size; return si; });
    await programarRecordatorios('p1', ['08:00'], true);
    expect(alPedir).toBe(1);
    expect(N.scheduleNotificationAsync).toHaveBeenCalledTimes(2);
  });

  it('sin puntualidad los recordatorios quedan, aunque sean aproximados', async () => {
    N.getExactAlarmPermissionsAsync.mockResolvedValue(no);
    pregunta.mockResolvedValue(false);
    expect(await programarRecordatorios('p1', ['08:00'], true)).toBe(true);
    expect(N.requestExactAlarmPermissionsAsync).not.toHaveBeenCalled();
    expect(programadas.size).toBe(1);
  });

  it('si la pantalla de ajustes falla, los recordatorios quedan', async () => {
    N.getExactAlarmPermissionsAsync.mockResolvedValue(no);
    N.requestExactAlarmPermissionsAsync.mockRejectedValue(new Error('sin pantalla'));
    expect(await programarRecordatorios('p1', ['08:00'], true)).toBe(true);
  });
});

describe('volver a armar al abrir la app', () => {
  it('vuelve a programar, pero no el que podría estar por sonar', async () => {
    await programarRecordatorios('p1', ['08:00', '12:00', '20:00']);
    N.scheduleNotificationAsync.mockClear();
    await rearmarRecordatorios(new Date(2026, 11, 31, 12, 20));
    expect(N.scheduleNotificationAsync.mock.calls.map(([n]) => n.content.data?.hora).sort()).toEqual(['08:00', '20:00']);
    expect(programadas.size).toBe(3);
  });

  it('cerca de medianoche también lo respeta', async () => {
    await programarRecordatorios('p1', ['23:40']);
    N.scheduleNotificationAsync.mockClear();
    await rearmarRecordatorios(new Date(2026, 11, 31, 0, 10));
    expect(N.scheduleNotificationAsync).not.toHaveBeenCalled();
  });
});
