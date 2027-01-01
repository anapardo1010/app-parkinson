import { createClient, SupabaseClient } from '@supabase/supabase-js';
import { canjearCodigo, crearCuenta, crearInvitacionNube, buscarCuenta } from '@/data/nube/cuenta';
import { FilaNube, Marca, nubeSupabase } from '@/data/nube/datos';
import { sincronizar } from '@/data/nube/sincronizar';
import {
  acompanantesDe, agregarCita, agregarPrescripcion, avisosPendientes, cambiarAvisoOff, catalogoMedicamentos, citasProximas, contactosDirectorio, contextoDeUsuario, tratamientoActual, deshacerReporte, deshacerRegistro, dosisEnRango,
  entrarConCuenta, estadoActual, guardarAplicacion, instrumentoActivo, marcarAvisoVisto, prepararBase, quitarRechazados, registrarEstado, registrarToma, reportarContacto, resumenCola, retirarAcompanante, sugerirContacto,
  ultimaAplicacion,
} from '@/data/repositorio';
import type { Db } from '@/data/db/tipos';
import { fechaISO, sumarDias } from '@/lib/fechas';
import { crearDbPrueba } from './dbPrueba';

jest.mock('expo-crypto', () => ({ randomUUID: () => jest.requireActual('crypto').randomUUID() }));

/**
 * Dos celulares contra Supabase **local**, con las reglas de verdad (spec 005c). No corre en `npm test`: necesita
 * `npx supabase@3.8.0 start` y las variables que explica supabase/README.md. Nunca acepta otra dirección.
 */
const URL = process.env.SUPABASE_LOCAL_URL ?? '';
const local = /^http:\/\/(127\.0\.0\.1|localhost):/.test(URL);
if (URL && !local) throw new Error('Esta prueba solo corre contra Supabase local.');

/** El entorno de pruebas de React Native reemplaza `fetch` por uno simulado: se usa el http de Node. */
const fetchDeNode = ((recurso: unknown, o: { method?: string; headers?: unknown; body?: string } = {}) =>
  new Promise((listo, mal) => {
    const cabeceras: Record<string, string> = {};
    new Headers(o.headers as never).forEach((v: string, k: string) => { cabeceras[k] = v; });
    if (o.body) cabeceras['content-length'] = String(Buffer.byteLength(o.body));
    const p = jest.requireActual('http').request(String(recurso), { method: o.method ?? 'GET', headers: cabeceras }, (r: import('http').IncomingMessage) => {
      let texto = '';
      r.setEncoding('utf8').on('data', (t: string) => { texto += t; }).on('end', () => listo({
        ok: r.statusCode! < 300, status: r.statusCode, statusText: r.statusMessage, headers: new Headers(r.headers as never),
        text: async () => texto, json: async () => JSON.parse(texto),
      }));
    });
    p.on('error', (e: Error) => mal(new TypeError(`fetch failed: ${e.message}`)));
    p.end(o.body);
  })) as unknown as typeof fetch;

const sinGuardar = { auth: { persistSession: false, autoRefreshToken: false }, global: { fetch: fetchDeNode } };
const rango = [fechaISO(new Date()), fechaISO(sumarDias(new Date(), 3))] as const;

(local ? describe : describe.skip)('sincronización contra Supabase local', () => {
  jest.setTimeout(60_000);
  let admin: SupabaseClient;

  async function persona(nombre: string, rol: 'paciente' | 'acompanante') {
    const correo = `${nombre}.${Date.now()}.${Math.floor(Math.random() * 1e6)}@ejemplo.test`.toLowerCase();
    const { data, error } = await admin.auth.admin.createUser({ email: correo, password: 'solo-local-123', email_confirm: true });
    if (error) throw error;
    const c = createClient(URL, process.env.SUPABASE_LOCAL_PUBLICA!, sinGuardar);
    const entrada = await c.auth.signInWithPassword({ email: correo, password: 'solo-local-123' });
    if (entrada.error) throw entrada.error;
    const id = data.user.id;
    await crearCuenta(c, { authId: id, correo, nombre, rol, aviso: true, investigacion: false, aceptadoEn: new Date().toISOString() });
    return { id, c, nube: nubeSupabase(c), db: await celular(c, id) };
  }
  async function celular(c: SupabaseClient, id: string): Promise<Db> {
    const db = await crearDbPrueba();
    await prepararBase(db);
    await entrarConCuenta(db, (await buscarCuenta(c, id))!);
    return db;
  }
  const bien = async (p: { db: Db; nube: ReturnType<typeof nubeSupabase>; id: string }) => {
    const r = await sincronizar(p.db, p.nube, p.id);
    expect(await p.db.todos('SELECT tabla, operacion, ultimo_error FROM cola_envio WHERE enviado_en IS NULL AND descartado_en IS NULL')).toEqual([]);
    expect(r.estado).toBe('ok');
    return r;
  };

  beforeAll(() => {
    admin = createClient(URL, process.env.SUPABASE_LOCAL_SECRETA!, sinGuardar);
  });

  it('recorrido completo de Ana y Luis', async () => {
    const ana = await persona('Ana', 'paciente');
    const luis = await persona('Luis', 'acompanante');
    const pac = (await contextoDeUsuario(ana.db, ana.id)).pacientes[0].pacienteId;

    // Ana registra de todo y sube.
    await agregarPrescripcion(ana.db, ana.id, pac, { medicamentoId: 'med-levodopa', cantidad: 1.5, unidad: 'tableta', horas: ['23:58', '23:59'] });
    await agregarCita(ana.db, ana.id, pac, { especialidad: 'neurologia', fechaHora: '2030-01-04T10:00', medico: 'Dra. Prueba', lugar: null });
    const animo = (await instrumentoActivo(ana.db, 'animo-diario'))!;
    await guardarAplicacion(ana.db, ana.id, pac, animo.id, [{ preguntaId: animo.preguntas[0].id, valor: 4 }]);
    // Un autoinforme (spec 002): la nube conoce sus preguntas y opciones, y acepta que lo conteste la persona.
    const gds = (await instrumentoActivo(ana.db, 'gds-15'))!;
    await guardarAplicacion(ana.db, ana.id, pac, gds.id, gds.preguntas.map((p) => ({ preguntaId: p.id, opcionId: p.opciones[0].id, valor: p.opciones[0].valor })));
    const [d1, d2] = await dosisEnRango(ana.db, ana.id, pac, ...rango);
    await registrarToma(ana.db, ana.id, d1.id, 'tomada');
    await deshacerRegistro(ana.db, ana.id, d1.id);
    await registrarToma(ana.db, ana.id, d1.id, 'no_tomada', 'olvido');
    await bien(ana);

    // Reenviar todo no duplica ni falla.
    const antes = (await ana.c.from('registro_toma').select('id')).data!.length;
    await ana.db.correr('UPDATE cola_envio SET enviado_en = NULL');
    await bien(ana);
    expect((await ana.c.from('registro_toma').select('id')).data).toHaveLength(antes);

    // Luis se une desde su celular; Ana lo ve en la bajada.
    const { codigo } = await crearInvitacionNube(ana.c, pac, 'ver_registrar');
    expect((await canjearCodigo(luis.c, codigo)).resultado).toBe('ok');
    await entrarConCuenta(luis.db, (await buscarCuenta(luis.c, luis.id))!);
    expect((await bien(luis)).horariosDe).toEqual([pac]);
    await bien(ana);
    const [vinculo] = await acompanantesDe(ana.db, ana.id, pac);
    expect(vinculo).toMatchObject({ nombre: 'Luis', avisarOff: 0 });

    // Mismos datos en los dos celulares.
    const ver = async (p: typeof ana) => (await dosisEnRango(p.db, p.id, pac, ...rango)).map((d) => [d.id, d.estado, d.motivo, d.cantidad, d.registradoPor, d.fuente]);
    expect(await ver(luis)).toEqual(await ver(ana));
    expect((await ultimaAplicacion(luis.db, luis.id, pac, 'animo-diario'))?.puntaje).toBe(4);

    expect((await ultimaAplicacion(luis.db, luis.id, pac, 'gds-15'))?.puntaje).toBe(10);
    const porAna = { id: jest.requireActual('crypto').randomUUID(), instrumento_id: 'gds-15-v1', paciente_id: pac, completado_en: '2030-01-04T10:00', fuente: 'paciente', registrado_por: ana.id };
    expect((await luis.c.from('aplicacion').insert(porAna)).error?.code).toBe('42501');

    // Off con aviso para Luis, que lo marca como visto.
    await cambiarAvisoOff(ana.db, ana.id, pac, vinculo.id, true);
    await registrarEstado(ana.db, ana.id, pac, 'off');
    await bien(ana);
    await bien(luis);
    expect((await estadoActual(luis.db, luis.id, pac))?.registradoPor).toBe('Ana');
    const [aviso] = await avisosPendientes(luis.db, luis.id);
    await marcarAvisoVisto(luis.db, luis.id, aviso.id);

    // Luis registra: en el celular de Ana queda como observado.
    await registrarToma(luis.db, luis.id, d2.id, 'tomada');
    await bien(luis);
    await bien(ana);
    expect((await dosisEnRango(ana.db, ana.id, pac, ...rango))[1]).toMatchObject({ estado: 'tomada', registradoPor: 'Luis', fuente: 'observado' });

    // Teléfono nuevo de Ana: baja todo y genera las mismas dosis.
    const nuevo = { ...ana, db: await celular(ana.c, ana.id) };
    await bien(nuevo);
    expect(await ver(nuevo)).toEqual(await ver(ana));

    // Por páginas de 2 llegan todas las filas, una vez cada una.
    const vistas: FilaNube[] = [];
    let desde: Marca | null = null;
    for (;;) {
      const p: FilaNube[] = await ana.nube.pagina('dosis_programada', { pacienteId: pac, desde, limite: 2 });
      vistas.push(...p);
      if (p.length < 2) break;
      desde = { momento: String(p[1].actualizado_en), id: String(p[1].id) };
    }
    expect(new Set(vistas.map((f) => f.id)).size).toBe(vistas.length);
    expect(vistas).toHaveLength((await ana.c.from('dosis_programada').select('id')).data!.length);

    // Permiso retirado a medias: rechazo marcado. Después, retirado del todo: el celular de Luis se vacía.
    await admin.from('vinculo_acompanante').update({ permiso_codigo: 'solo_ver' }).eq('id', vinculo.id);
    await registrarToma(luis.db, luis.id, d1.id, 'tarde');
    expect((await sincronizar(luis.db, luis.nube, luis.id)).estado).toBe('ok');
    expect(await resumenCola(luis.db)).toMatchObject({ pendientes: 0, fallidos: 1 });
    await quitarRechazados(luis.db, luis.id);
    await bien(luis);
    expect(await resumenCola(luis.db)).toMatchObject({ pendientes: 0, fallidos: 0 });
    expect(await ver(luis)).toEqual(await ver(ana));
    await retirarAcompanante(ana.db, ana.id, pac, vinculo.id);
    await bien(ana);
    expect((await sincronizar(luis.db, luis.nube, luis.id)).retirados).toEqual([{ pacienteId: pac, nombre: 'Ana' }]);
    expect(await luis.db.todos('SELECT id FROM registro_toma')).toEqual([]);

    // Cuenta bloqueada.
    const { error } = await admin.rpc('bloquear_cuenta', { usuario_id: ana.id });
    expect(error).toBeNull();
    expect((await sincronizar(ana.db, ana.nube, ana.id)).estado).toBe('bloqueada');
    expect(await ana.db.todos('SELECT id FROM paciente')).toEqual([]);
    await expect(buscarCuenta(ana.c, ana.id)).rejects.toMatchObject({ tipo: 'cuenta_bloqueada' });
  });

  it('un medicamento y una especialidad escritos por la persona llegan a su acompañante y a nadie más (spec 022)', async () => {
    const [ana, luis, eva] = [await persona('Ana', 'paciente'), await persona('Luis', 'acompanante'), await persona('Eva', 'paciente')];
    const pac = (await contextoDeUsuario(ana.db, ana.id)).pacientes[0].pacienteId;
    const pacEva = (await contextoDeUsuario(eva.db, eva.id)).pacientes[0].pacienteId;
    await agregarPrescripcion(ana.db, ana.id, pac, { otro: { nombre: 'Aspirina', presentacion: '100 mg' }, cantidad: 1, unidad: 'tableta', horas: ['23:59'] });
    await agregarPrescripcion(ana.db, ana.id, pac, { medicamentoId: 'med-rotigotina-4', cantidad: 1, unidad: 'parche', horas: ['23:59'] });
    await agregarCita(ana.db, ana.id, pac, { especialidad: null, especialidadOtra: 'Cardiología', fechaHora: '2030-01-04T10:00', medico: null, lugar: null });
    await bien(ana);
    const { codigo } = await crearInvitacionNube(ana.c, pac, 'ver_registrar');
    expect((await canjearCodigo(luis.c, codigo)).resultado).toBe('ok');
    await entrarConCuenta(luis.db, (await buscarCuenta(luis.c, luis.id))!);
    await bien(luis);
    await bien(eva);
    const propios = async (p: typeof ana, de: string) => (await catalogoMedicamentos(p.db, p.id, de)).filter((m) => m.propio).map((m) => m.nombre);
    expect(await propios(luis, pac)).toEqual(['Aspirina']);
    expect(await propios(eva, pacEva)).toEqual([]);
    expect(await eva.db.primero("SELECT id FROM medicamento WHERE nombre_generico = 'Aspirina'")).toBeNull();
    expect((await citasProximas(luis.db, luis.id, pac))[0].especialidad).toBe('Cardiología');
    // La bajada del catálogo general no trae lo de nadie, tampoco lo propio.
    expect((await ana.nube.pagina('medicamento', { pacienteId: null, desde: null, limite: 500 })).filter((m) => m.paciente_id)).toEqual([]);
    // Luis agrega otro y Ana lo recibe.
    await agregarPrescripcion(luis.db, luis.id, pac, { otro: { nombre: 'Levodopa genérica', presentacion: null, esParkinson: true }, cantidad: 1, unidad: 'tableta', horas: ['23:58'] });
    await bien(luis);
    await bien(ana);
    expect(await propios(ana, pac)).toEqual(['Aspirina', 'Levodopa genérica']);
    expect((await tratamientoActual(ana.db, ana.id, pac)).map((t) => [t.medicamento, t.esParkinson]))
      .toEqual(expect.arrayContaining([['Aspirina', 0], ['Levodopa genérica', 1]]));
  });

  it('directorio: bajan solo los publicados, y un reporte sube y se deshace (spec 014)', async () => {
    const ana = await persona('Ana', 'paciente');
    await ana.db.correr("UPDATE contacto_directorio SET telefono = 'viejo' WHERE id = 'dir-pue-angeles'");
    await bien(ana);
    const contactos = await contactosDirectorio(ana.db, 'PUE');
    expect(contactos).toHaveLength(5);
    expect(contactos.find((c) => c.id === 'dir-pue-angeles')?.telefono).toBe('222 303 6600');
    const reporte = await reportarContacto(ana.db, ana.id, 'dir-pue-angeles', 'No contestan');
    const sugerido = await sugerirContacto(ana.db, ana.id, 'JAL', 'Un lugar');
    await bien(ana);
    await deshacerReporte(ana.db, ana.id, reporte);
    await bien(ana);
    const { data } = await admin.from('reporte_contacto').select('id, contacto_id, estado_codigo, comentario, eliminado_en').eq('usuario_id', ana.id).order('creado_en');
    expect(data).toMatchObject([
      { id: reporte, contacto_id: 'dir-pue-angeles', comentario: 'No contestan', eliminado_en: expect.any(String) },
      { id: sugerido, contacto_id: null, estado_codigo: 'JAL', eliminado_en: null },
    ]);
  });

  it('sin conexión: PostgREST de verdad se clasifica como sin internet y nada se marca como fallido', async () => {
    const ana = await persona('Ana', 'paciente');
    const pac = (await contextoDeUsuario(ana.db, ana.id)).pacientes[0].pacienteId;
    await agregarCita(ana.db, ana.id, pac, { especialidad: 'neurologia', fechaHora: '2030-01-04T10:00', medico: null, lugar: null });
    const caido = createClient('http://127.0.0.1:9', 'x', sinGuardar);
    const nube = { ...nubeSupabase(caido), sesion: async () => ana.id, bloqueada: async () => false };
    expect((await sincronizar(ana.db, nube, ana.id)).estado).toBe('sin_internet');
    expect(await resumenCola(ana.db)).toMatchObject({ pendientes: 1, fallidos: 0 });
    await bien(ana);
  });
});
