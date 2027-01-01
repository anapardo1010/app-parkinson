import {
  agregarPrescripcion, asegurarDosis, catalogoMedicamentos, contextoDeUsuario, dosisEnRango, entrarConCuenta, prepararBase,
} from '@/data/repositorio';
import type { Db } from '@/data/db/tipos';
import { fechaISO, sumarDias } from '@/lib/fechas';
import { olvidarAviso, posponer } from '@/notifications/recordatorios';
import { atenderRespuesta, avisoDeApoyo, fechaDeLaDosis } from '@/notifications/respuesta';
import { crearDbPrueba } from './dbPrueba';
import { ANA, cuentaDeAna, PACIENTE } from './personasPrueba';

jest.mock('expo-crypto', () => ({ randomUUID: () => jest.requireActual('crypto').randomUUID() }));
jest.mock('expo-notifications', () => ({}));
jest.mock('@/notifications/recordatorios', () => ({ ACCION_TOMADA: 'tomada', ACCION_POSPONER: 'posponer', posponer: jest.fn(), olvidarAviso: jest.fn(async () => {}) }));

describe('fecha de la dosis de un aviso (spec 018a)', () => {
  it('es la del día en que sonó', () => {
    expect(fechaDeLaDosis(new Date(2026, 11, 31, 8, 4), '08:00')).toBe('2026-12-31');
  });
  it('un aviso de las 22:00 que sonó pasada la medianoche es de ayer', () => {
    expect(fechaDeLaDosis(new Date(2027, 0, 1, 0, 10), '22:00')).toBe('2026-12-31');
  });
});

describe('responder a la notificación', () => {
  let db: Db;
  // Pasado mañana: las dosis de hoy que ya pasaron no se crean, y la prueba no debe depender de la hora.
  const hoy = sumarDias(new Date(), 2);
  const aviso = (accion: string, extra: { pacienteId?: string; hora?: string } = {}, momento = new Date(hoy.getFullYear(), hoy.getMonth(), hoy.getDate(), 8, 1)) => ({
    actionIdentifier: accion,
    notification: { date: momento.getTime(), request: { identifier: 'x', content: { data: { pacienteId: PACIENTE, hora: '08:00', ...extra } }, trigger: null } },
  }) as never;
  const contexto = () => contextoDeUsuario(db, ANA);
  const estados = async (dia: Date) =>
    (await dosisEnRango(db, ANA, PACIENTE, fechaISO(dia), fechaISO(sumarDias(dia, 1)))).map((d) => [d.programada.slice(11, 16), d.estado]);

  beforeEach(async () => {
    jest.clearAllMocks();
    db = await crearDbPrueba();
    await prepararBase(db);
    await entrarConCuenta(db, cuentaDeAna());
    const [m] = await catalogoMedicamentos(db, ANA, PACIENTE);
    await agregarPrescripcion(db, ANA, PACIENTE, { medicamentoId: m.id, cantidad: 1, unidad: 'tableta', horas: ['08:00', '22:00'] });
    await asegurarDosis(db, PACIENTE, new Date(), 4);
  });

  it('un medicamento que escribió la persona se registra desde su recordatorio, igual que los demás (spec 022)', async () => {
    await agregarPrescripcion(db, ANA, PACIENTE, { otro: { nombre: 'Aspirina', presentacion: '100 mg' }, cantidad: 1, unidad: 'tableta', horas: ['08:00'] });
    await asegurarDosis(db, PACIENTE, new Date(), 4);
    expect(await atenderRespuesta(db, await contexto(), aviso('tomada'))).toBe('registrada');
    expect(await estados(hoy)).toEqual([['08:00', 'tomada'], ['08:00', 'tomada'], ['22:00', null]]);
  });

  it('"Tomada" registra solo la dosis de esa hora, y una sola vez', async () => {
    expect(await atenderRespuesta(db, await contexto(), aviso('tomada'))).toBe('registrada');
    expect(await estados(hoy)).toEqual([['08:00', 'tomada'], ['22:00', null]]);
    await atenderRespuesta(db, await contexto(), aviso('tomada'));
    expect((await db.todos('SELECT id FROM registro_toma')).length).toBe(1);
  });

  it('pasada la medianoche registra la de ayer, no la de hoy', async () => {
    const ayer = sumarDias(hoy, -1);
    const medianoche = new Date(hoy.getFullYear(), hoy.getMonth(), hoy.getDate(), 0, 10);
    expect(await atenderRespuesta(db, await contexto(), aviso('tomada', { hora: '22:00' }, medianoche))).toBe('registrada');
    expect(await estados(ayer)).toEqual([['08:00', null], ['22:00', 'tomada']]);
    expect(await estados(hoy)).toEqual([['08:00', null], ['22:00', null]]);
  });

  it('tras varios días sin abrir la app, crea la dosis de ese día y la registra', async () => {
    await db.correr('DELETE FROM cola_envio');
    await db.correr('DELETE FROM dosis_programada');
    expect(await atenderRespuesta(db, await contexto(), aviso('tomada'))).toBe('registrada');
    expect(await estados(hoy)).toEqual([['08:00', 'tomada'], ['22:00', null]]);
    expect(olvidarAviso).toHaveBeenCalledTimes(1);
  });

  it('si no hay dosis a esa hora, avisa que no se registró', async () => {
    expect(await atenderRespuesta(db, await contexto(), aviso('tomada', { hora: '14:00' }))).toBe('sin_dosis');
    expect(olvidarAviso).not.toHaveBeenCalled();
  });

  it('quien solo puede ver no registra', async () => {
    const ctx = await contexto();
    const soloVer = { ...ctx, pacientes: ctx.pacientes.map((p) => ({ ...p, puedeRegistrar: false })) };
    expect(await atenderRespuesta(db, soloVer, aviso('tomada'))).toBe('abrir');
    expect(await estados(hoy)).toEqual([['08:00', null], ['22:00', null]]);
  });

  it('sin sesión, o con un aviso de otra persona, no hace nada', async () => {
    expect(await atenderRespuesta(db, null, aviso('tomada'))).toBe('nada');
    expect(await atenderRespuesta(db, await contexto(), aviso('posponer', { pacienteId: 'otra' }))).toBe('abrir');
    expect(posponer).not.toHaveBeenCalled();
  });

  it('"Recordarme en 15 minutos" vuelve a programar', async () => {
    expect(await atenderRespuesta(db, await contexto(), aviso('posponer'))).toBe('pospuesta');
    expect(posponer).toHaveBeenCalledTimes(1);
  });

  it('tocar el aviso solo abre la app', async () => {
    expect(await atenderRespuesta(db, await contexto(), aviso('expo.modules.notifications.actions.DEFAULT'))).toBe('abrir');
  });
});

describe('tocar un aviso de apoyo (spec 015)', () => {
  const contexto = { usuarioId: 'beto', pacientes: [{ pacienteId: 'pac-ana' }] } as never;
  const data = { tipo: 'aviso_apoyo', avisoId: 'av-1', pacienteId: 'pac-ana', destino: 'beto' };

  it('abre el aviso de la persona que acompaña', () => {
    expect(avisoDeApoyo(data, contexto)).toEqual({ avisoId: 'av-1', pacienteId: 'pac-ana' });
  });

  it('no abre nada si es de otra cuenta, de alguien que ya no acompaña o sin sesión', () => {
    expect(avisoDeApoyo({ ...data, destino: 'fabio' }, contexto)).toBeNull();
    expect(avisoDeApoyo({ ...data, pacienteId: 'pac-otra' }, contexto)).toBeNull();
    expect(avisoDeApoyo(data, null)).toBeNull();
    expect(avisoDeApoyo({ pacienteId: 'pac-ana', hora: '08:00' }, contexto)).toBeNull();
  });
});
