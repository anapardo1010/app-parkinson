import {
  AnotarEnvio, AvisoPorEnviar, BaseAvisos, CANAL_APOYO, expoHttp, MensajeExpo, mismoSecreto, procesar, ServicioExpo, textoAviso, TIPO_APOYO,
} from '../supabase/functions/_compartido/avisos';
import { MEDICAMENTOS } from '@/data/semilla/medicamentos';

/* Función de envío del spec 015, con la base y Expo simulados. */

function aviso(n: number, celulares: number, nombre = 'María'): AvisoPorEnviar {
  return {
    aviso_id: `aviso-${n}`, usuario_id: `beto-${n}`, paciente_id: 'pac-ana', nombre,
    dispositivos: Array.from({ length: celulares }, (_, i) => ({ id: `cel-${n}-${i}`, token: `ExponentPushToken[${n}-${i}]` })),
  };
}

function base(avisos: AvisoPorEnviar[], tickets: { id: string; dispositivo_id: string }[] = []) {
  const envios: AnotarEnvio[] = [];
  const recibos: { recibos: { id: string; resultado: string }[]; invalidos: string[] }[] = [];
  const b: BaseAvisos = {
    tomar: async () => avisos,
    anotarEnvio: async (a) => void envios.push(a),
    ticketsPorRevisar: async () => tickets,
    anotarRecibos: async (r, invalidos) => void recibos.push({ recibos: r, invalidos }),
  };
  return { b, envios, recibos };
}

function expo(responder: (m: MensajeExpo) => { status: 'ok'; id: string } | { status: 'error'; message: string; details?: { error?: string } } = (m) => ({ status: 'ok', id: `t-${m.to}` })) {
  const lotes: MensajeExpo[][] = [];
  const e: ServicioExpo = {
    enviar: async (m) => {
      lotes.push(m);
      return m.map(responder);
    },
    recibos: jest.fn(async () => ({})),
  };
  return { e, lotes };
}

test('manda a cada celular activo del acompañante elegido y a nadie más', async () => {
  const { b, envios } = base([aviso(1, 2)]);
  const { e, lotes } = expo();
  const r = await procesar({ base: b, expo: e });
  expect(lotes.flat().map((m) => m.to)).toEqual(['ExponentPushToken[1-0]', 'ExponentPushToken[1-1]']);
  expect(envios).toEqual([{
    aviso_id: 'aviso-1', estado: 'enviado', detalle: null, invalidos: [],
    tickets: [{ id: 't-ExponentPushToken[1-0]', dispositivo_id: 'cel-1-0' }, { id: 't-ExponentPushToken[1-1]', dispositivo_id: 'cel-1-1' }],
  }]);
  expect(r).toEqual({ enviados: 1, fallidos: 0, revisados: 0 });
});

test('el mensaje usa el canal de avisos, prioridad alta y solo ids en los datos', async () => {
  const { b } = base([aviso(1, 1)]);
  const { e, lotes } = expo();
  await procesar({ base: b, expo: e });
  expect(lotes[0][0]).toEqual({
    to: 'ExponentPushToken[1-0]', title: 'Tulipán', body: 'María le mandó un aviso. Esté al pendiente.',
    data: { tipo: TIPO_APOYO, avisoId: 'aviso-1', pacienteId: 'pac-ana', destino: 'beto-1' },
    channelId: CANAL_APOYO, priority: 'high', sound: 'default', ttl: 7200,
  });
});

test('el texto no dice Parkinson, off, ayuda ni el nombre de un medicamento', () => {
  const { title, body } = textoAviso('María');
  const texto = `${title} ${body}`.toLowerCase();
  expect(texto).not.toMatch(/parkinson|\boff\b|apoyo|ayuda|necesita/);
  for (const [, generico, comercial] of MEDICAMENTOS) {
    for (const palabra of [generico, comercial ?? ''].flatMap((n) => n.toLowerCase().split(/[\s/]+/)).filter((p) => p.length > 3)) {
      expect(texto).not.toContain(palabra);
    }
  }
});

test('nombre vacío o muy largo', () => {
  expect(textoAviso('   ').body).toBe('Su familiar le mandó un aviso. Esté al pendiente.');
  expect(textoAviso('M'.repeat(80)).body).toBe(`${'M'.repeat(40)} le mandó un aviso. Esté al pendiente.`);
  expect(textoAviso('  Ana  ').body).toBe('Ana le mandó un aviso. Esté al pendiente.');
});

test('un token que Expo ya no reconoce se desactiva; si todos fallan, el aviso queda fallido', async () => {
  const { b, envios } = base([aviso(1, 2), aviso(2, 1)]);
  const { e } = expo((m) => (m.to === 'ExponentPushToken[1-0]' || m.to === 'ExponentPushToken[2-0]'
    ? { status: 'error', message: 'no', details: { error: 'DeviceNotRegistered' } }
    : { status: 'ok', id: 'bien' }));
  const r = await procesar({ base: b, expo: e });
  expect(envios[0]).toMatchObject({ aviso_id: 'aviso-1', estado: 'enviado', invalidos: ['cel-1-0'], tickets: [{ id: 'bien', dispositivo_id: 'cel-1-1' }] });
  expect(envios[1]).toMatchObject({ aviso_id: 'aviso-2', estado: 'fallido', invalidos: ['cel-2-0'], detalle: 'DeviceNotRegistered' });
  expect(r).toEqual({ enviados: 1, fallidos: 1, revisados: 0 });
});

test('si Expo no responde, el aviso vuelve a quedar pendiente para otra vuelta', async () => {
  const { b, envios } = base([aviso(1, 1)]);
  const e: ServicioExpo = { enviar: async () => { throw new Error('red'); }, recibos: async () => ({}) };
  await procesar({ base: b, expo: e });
  expect(envios).toEqual([{ aviso_id: 'aviso-1', estado: 'pendiente', detalle: 'sin_respuesta', tickets: [], invalidos: [] }]);
});

test('un límite de Expo también se reintenta', async () => {
  const { b, envios } = base([aviso(1, 1)]);
  const { e } = expo(() => ({ status: 'error', message: 'despacio', details: { error: 'MessageRateExceeded' } }));
  await procesar({ base: b, expo: e });
  expect(envios[0]).toMatchObject({ estado: 'pendiente', detalle: 'MessageRateExceeded' });
});

test('si anotar un aviso falla, los demás del lote se anotan igual (no se reenvían)', async () => {
  const { b, envios } = base([aviso(1, 1), aviso(2, 1)]);
  const anotar = b.anotarEnvio;
  b.anotarEnvio = async (a) => {
    if (a.aviso_id === 'aviso-1') throw new Error('base ocupada');
    return anotar(a);
  };
  const { e } = expo();
  await expect(procesar({ base: b, expo: e })).rejects.toThrow('base ocupada');
  expect(envios.map((x) => x.aviso_id)).toEqual(['aviso-2']);
});

test('más de 100 celulares van en varios lotes', async () => {
  const { b, envios } = base([aviso(1, 80), aviso(2, 70)]);
  const { e, lotes } = expo();
  await procesar({ base: b, expo: e });
  expect(lotes.map((l) => l.length)).toEqual([100, 50]);
  expect(envios.map((x) => x.tickets.length)).toEqual([80, 70]);
});

test('sin avisos no llama a Expo', async () => {
  const { b } = base([]);
  const { e, lotes } = expo();
  await procesar({ base: b, expo: e });
  expect(lotes).toEqual([]);
  expect(e.recibos).not.toHaveBeenCalled();
});

test('revisa los recibos y desactiva los celulares que ya no existen', async () => {
  const { b, recibos } = base([], [{ id: 't1', dispositivo_id: 'cel-a' }, { id: 't2', dispositivo_id: 'cel-b' }, { id: 't3', dispositivo_id: 'cel-c' }]);
  const e: ServicioExpo = {
    enviar: async () => [],
    recibos: async () => ({ t1: { status: 'ok' }, t2: { status: 'error', message: 'x', details: { error: 'DeviceNotRegistered' } } }),
  };
  const r = await procesar({ base: b, expo: e });
  expect(recibos).toEqual([{ recibos: [{ id: 't1', resultado: 'ok' }, { id: 't2', resultado: 'DeviceNotRegistered' }], invalidos: ['cel-b'] }]);
  expect(r.revisados).toBe(2);
});

test('expoHttp manda a la dirección de Expo y lee los tickets', async () => {
  const llamadas: { url: string; init: RequestInit }[] = [];
  const falsoFetch = (async (url: string, init: RequestInit) => {
    llamadas.push({ url, init });
    return new Response(JSON.stringify({ data: [{ status: 'ok', id: 'abc' }] }), { status: 200 });
  }) as unknown as typeof fetch;
  const servicio = expoHttp(falsoFetch, 'llave');
  const tickets = await servicio.enviar([{ to: 'ExponentPushToken[x]' } as MensajeExpo]);
  expect(tickets).toEqual([{ status: 'ok', id: 'abc' }]);
  expect(llamadas[0].url).toBe('https://exp.host/--/api/v2/push/send');
  expect((llamadas[0].init.headers as Record<string, string>).Authorization).toBe('Bearer llave');
});

test('expoHttp avisa si Expo rechaza toda la petición', async () => {
  const falsoFetch = (async () => new Response(JSON.stringify({ errors: [{ code: 'TOO_MANY_REQUESTS' }] }), { status: 429 })) as unknown as typeof fetch;
  await expect(expoHttp(falsoFetch).enviar([{ to: 'x' } as MensajeExpo])).rejects.toThrow('TOO_MANY_REQUESTS');
});

test('mismoSecreto', () => {
  expect(mismoSecreto('abc', 'abc')).toBe(true);
  expect(mismoSecreto('abc', 'abd')).toBe(false);
  expect(mismoSecreto('abc', 'abcd')).toBe(false);
  expect(mismoSecreto('', '')).toBe(false);
  expect(mismoSecreto(null, 'abc')).toBe(false);
});
