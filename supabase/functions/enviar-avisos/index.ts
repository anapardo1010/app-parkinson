// Edge Function del spec 015: manda por Expo Push los avisos al acompañante.
// La llama pg_cron (migración 0009, interno.despachar_avisos) con el encabezado x-tulipan-secreto.
// Se despliega sin verificar JWT: la protege ese secreto. Ver supabase/README.md, "Avisos al acompañante".
//
// Secretos de la función: AVISOS_SECRETO (obligatorio), EXPO_ACCESS_TOKEN (opcional, si se activa la seguridad
// reforzada de Expo) y EXPO_PUSH_URL (solo para pruebas locales).

// eslint-disable-next-line import/no-unresolved -- especificador de Deno; Node no lo resuelve
import { createClient } from 'npm:@supabase/supabase-js@2.121.0';
import { AvisoPorEnviar, BaseAvisos, expoHttp, mismoSecreto, procesar } from '../_compartido/avisos.ts';

function llaveDelServidor(): string {
  const llaves = Deno.env.get('SUPABASE_SECRET_KEYS');
  if (llaves) {
    const valor = (JSON.parse(llaves) as Record<string, string>).default;
    if (valor) return valor;
  }
  return Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? '';
}

Deno.serve(async (req) => {
  if (req.method !== 'POST' || !mismoSecreto(req.headers.get('x-tulipan-secreto'), Deno.env.get('AVISOS_SECRETO') ?? null)) {
    return new Response('No autorizado', { status: 401 });
  }
  const c = createClient(Deno.env.get('SUPABASE_URL') ?? '', llaveDelServidor(), { auth: { persistSession: false } });
  const rpc = async <T>(fn: string, args: Record<string, unknown>) => {
    const { data, error } = await c.rpc(fn, args);
    if (error) throw new Error(`${fn}: ${error.code ?? ''} ${error.message}`);
    return data as T;
  };
  const base: BaseAvisos = {
    tomar: () => rpc<AvisoPorEnviar[]>('tomar_avisos', {}),
    anotarEnvio: (a) => rpc('anotar_envio', { aviso_id: a.aviso_id, estado: a.estado, detalle: a.detalle, tickets: a.tickets, invalidos: a.invalidos }),
    ticketsPorRevisar: () => rpc('tickets_por_revisar', {}),
    anotarRecibos: (recibos, invalidos) => rpc('anotar_recibos', { recibos, invalidos }),
  };
  const expo = expoHttp(fetch, Deno.env.get('EXPO_ACCESS_TOKEN') ?? undefined, Deno.env.get('EXPO_PUSH_URL') ?? undefined);
  try {
    return Response.json(await procesar({ base, expo }));
  } catch (e) {
    // Sin datos de la persona: solo qué paso falló.
    console.error(String(e));
    return new Response('Error', { status: 500 });
  }
});
