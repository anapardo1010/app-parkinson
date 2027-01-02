/**
 * Envío de avisos al acompañante por Expo Push (spec 015). TypeScript sin imports: lo usan la Edge Function
 * (`enviar-avisos`, en Deno), la app (constantes) y las pruebas de Jest.
 *
 * La base ya decidió a quién mandar (`tomar_avisos`, migración 0010). Aquí solo se arma el mensaje, se manda y se anota
 * el resultado. Nunca se anota el texto ni el token: solo ids, estado y códigos de error de Expo.
 */

/** Canal de Android de estos avisos. La app lo crea con su sonido propio; si no existe, Android no muestra el aviso. */
export const CANAL_APOYO = 'avisos-apoyo';
/** `data.tipo` de la notificación: así la app sabe que debe abrir el aviso. */
export const TIPO_APOYO = 'aviso_apoyo';

const LARGO_NOMBRE = 40;
/** Si el celular está apagado, Expo lo guarda 2 horas; después ya no tiene sentido (provisional). */
const VIGENCIA_S = 7200;
const LOTE = 100; // máximo de Expo por petición
const LOTE_RECIBOS = 1000;

/**
 * Lo que se ve en la pantalla bloqueada. Nunca la enfermedad, el estado ni un medicamento (constitución §3):
 * solo el nombre preferido de la persona.
 */
export function textoAviso(nombre: string): { title: string; body: string } {
  const limpio = nombre.trim().slice(0, LARGO_NOMBRE).trim() || 'Su familiar';
  return { title: 'Tulipán', body: `${limpio} le mandó un aviso. Esté al pendiente.` };
}

export type AvisoPorEnviar = {
  aviso_id: string;
  usuario_id: string;
  paciente_id: string;
  nombre: string;
  dispositivos: { id: string; token: string }[];
};

export type AnotarEnvio = {
  aviso_id: string;
  estado: 'enviado' | 'fallido' | 'pendiente';
  detalle: string | null;
  tickets: { id: string; dispositivo_id: string }[];
  invalidos: string[];
};

export interface BaseAvisos {
  tomar(): Promise<AvisoPorEnviar[]>;
  anotarEnvio(a: AnotarEnvio): Promise<void>;
  ticketsPorRevisar(): Promise<{ id: string; dispositivo_id: string }[]>;
  anotarRecibos(recibos: { id: string; resultado: string }[], invalidos: string[]): Promise<void>;
}

export type MensajeExpo = {
  to: string;
  title: string;
  body: string;
  data: { tipo: string; avisoId: string; pacienteId: string; destino: string };
  channelId: string;
  priority: 'high';
  sound: 'default';
  ttl: number;
};

type ErrorExpo = { status: 'error'; message?: string; details?: { error?: string } };
export type TicketExpo = { status: 'ok'; id: string } | ErrorExpo;
export type ReciboExpo = { status: 'ok' } | ErrorExpo;

export interface ServicioExpo {
  enviar(mensajes: MensajeExpo[]): Promise<TicketExpo[]>;
  recibos(ids: string[]): Promise<Record<string, ReciboExpo>>;
}

/** Errores que se quitan solos: se vuelve a intentar en la siguiente vuelta. */
const PASAJEROS = new Set(['MessageRateExceeded', 'sin_respuesta']);
const codigo = (e: ErrorExpo) => e.details?.error ?? 'error';

const partir = <T>(lista: T[], tamano: number) =>
  Array.from({ length: Math.ceil(lista.length / tamano) }, (_, i) => lista.slice(i * tamano, (i + 1) * tamano));

export async function procesar({ base, expo }: { base: BaseAvisos; expo: ServicioExpo }) {
  const resultado = { enviados: 0, fallidos: 0, revisados: 0 };

  let errorAlAnotar: unknown = null;
  const avisos = await base.tomar();
  const envios = avisos.flatMap((a) => a.dispositivos.map((d) => ({ aviso: a, dispositivo: d })));
  const tickets = new Map<(typeof envios)[number], TicketExpo>();
  for (const lote of partir(envios, LOTE)) {
    const mensajes: MensajeExpo[] = lote.map(({ aviso: a, dispositivo: d }) => ({
      to: d.token,
      ...textoAviso(a.nombre),
      data: { tipo: TIPO_APOYO, avisoId: a.aviso_id, pacienteId: a.paciente_id, destino: a.usuario_id },
      channelId: CANAL_APOYO,
      priority: 'high',
      sound: 'default',
      ttl: VIGENCIA_S,
    }));
    let respuesta: TicketExpo[] = [];
    try {
      respuesta = await expo.enviar(mensajes);
    } catch {
      respuesta = [];
    }
    lote.forEach((e, i) => tickets.set(e, respuesta[i] ?? { status: 'error', details: { error: 'sin_respuesta' } }));
  }

  for (const a of avisos) {
    const anotado: AnotarEnvio = { aviso_id: a.aviso_id, estado: 'fallido', detalle: null, tickets: [], invalidos: [] };
    const errores: string[] = [];
    for (const [e, t] of tickets) {
      if (e.aviso !== a) continue;
      if (t.status === 'ok') anotado.tickets.push({ id: t.id, dispositivo_id: e.dispositivo.id });
      else {
        errores.push(codigo(t));
        if (codigo(t) === 'DeviceNotRegistered') anotado.invalidos.push(e.dispositivo.id);
      }
    }
    if (anotado.tickets.length) anotado.estado = 'enviado';
    else if (errores.length && errores.every((c) => PASAJEROS.has(c))) anotado.estado = 'pendiente';
    anotado.detalle = errores.length ? Array.from(new Set(errores)).join(',') : null;
    // Si la base falla con uno, los demás se anotan igual: sin anotar, a los 5 minutos se volverían a mandar.
    try {
      await base.anotarEnvio(anotado);
    } catch (e) {
      errorAlAnotar ??= e;
      continue;
    }
    if (anotado.estado === 'enviado') resultado.enviados++;
    else if (anotado.estado === 'fallido') resultado.fallidos++;
  }
  if (errorAlAnotar) throw errorAlAnotar;

  // Los recibos dicen si el celular de verdad lo recibió: un token que ya no existe solo se sabe aquí.
  const porRevisar = await base.ticketsPorRevisar();
  for (const lote of partir(porRevisar, LOTE_RECIBOS)) {
    let recibos: Record<string, ReciboExpo>;
    try {
      recibos = await expo.recibos(lote.map((t) => t.id));
    } catch {
      continue; // la siguiente vuelta los vuelve a pedir
    }
    const anotados = lote.filter((t) => recibos[t.id]).map((t) => {
      const r = recibos[t.id];
      return { id: t.id, resultado: r.status === 'ok' ? 'ok' : codigo(r), dispositivo_id: t.dispositivo_id };
    });
    if (!anotados.length) continue;
    await base.anotarRecibos(
      anotados.map(({ id, resultado: r }) => ({ id, resultado: r })),
      anotados.filter((r) => r.resultado === 'DeviceNotRegistered').map((r) => r.dispositivo_id),
    );
    resultado.revisados += anotados.length;
  }
  return resultado;
}

/** El servicio de Expo Push. `url` cambia solo en pruebas locales (un servidor falso). */
export function expoHttp(hacerFetch: typeof fetch, token?: string, url = 'https://exp.host/--/api/v2/push'): ServicioExpo {
  const pedir = async (ruta: string, cuerpo: unknown) => {
    const r = await hacerFetch(`${url}/${ruta}`, {
      method: 'POST',
      headers: {
        Accept: 'application/json',
        'Content-Type': 'application/json',
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
      body: JSON.stringify(cuerpo),
    });
    const json = (await r.json().catch(() => ({}))) as { data?: unknown; errors?: { code?: string }[] };
    if (!r.ok || json.errors?.length || json.data === undefined) {
      throw new Error(json.errors?.map((e) => e.code).join(',') || `estado ${r.status}`);
    }
    return json.data;
  };
  return {
    enviar: async (mensajes) => (await pedir('send', mensajes)) as TicketExpo[],
    recibos: async (ids) => (await pedir('getReceipts', { ids })) as Record<string, ReciboExpo>,
  };
}

/** Compara el secreto sin revelar por el tiempo cuántos caracteres coinciden. */
export function mismoSecreto(recibido: string | null, esperado: string | null): boolean {
  if (!recibido || !esperado) return false;
  let diferencia = recibido.length ^ esperado.length;
  for (let i = 0; i < esperado.length; i++) diferencia |= esperado.charCodeAt(i) ^ (recibido.charCodeAt(i % (recibido.length || 1)) || 0);
  return diferencia === 0;
}
