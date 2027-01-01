import { readdirSync, readFileSync } from 'fs';
import { join } from 'path';
import { sincronizar } from '@/data/nube/sincronizar';
import { entrarConCuenta, fuentesAprende, prepararBase } from '@/data/repositorio';
import { FUENTES } from '@/data/semilla/aprende';
import type { Db } from '@/data/db/tipos';
import { actualizarFuentes } from '@/features/aprende/actualizar';
import { canalDe, feedDe, leerFeed } from '@/features/aprende/feed';
import { fechaConAnio } from '@/lib/fechas';
import { crearDbPrueba } from './dbPrueba';
import { ANA, cuentaDeAna } from './personasPrueba';
import { crearServidor } from './servidorEnMemoria';

jest.mock('expo-crypto', () => ({ randomUUID: () => jest.requireActual('crypto').randomUUID() }));

const XML = readFileSync(join(__dirname, 'feed-ejemplo.xml'), 'utf8');
const JPEG = new Uint8Array([0xff, 0xd8, 1, 0xff, 0xd9]);
const AHORA = new Date(2027, 0, 16, 10, 0);
const horasDespues = (h: number) => new Date(AHORA.getTime() + h * 3600_000);

const base = async () => {
  const db = await crearDbPrueba();
  await prepararBase(db);
  return db;
};

describe('feed del canal (spec 020)', () => {
  it('lee título, fecha, enlace y miniatura, con acentos y signos, del más nuevo al más viejo', () => {
    expect(leerFeed(XML)).toEqual([
      { id: 'yt:video:dos', titulo: 'Resignificar en familia', publicado_en: expect.stringMatching(/^2027-01-15T\d\d:00:00$/),
        enlace: 'https://www.youtube.com/shorts/dos', miniatura: 'https://i4.ytimg.com/vi/dos/hqdefault.jpg' },
      { id: 'yt:video:uno', titulo: '#1 ¿Qué es la "rutina"? Niñez, sueño & música | It\'s 🌷', publicado_en: expect.stringMatching(/^2027-01-08T\d\d:00:00$/),
        enlace: 'https://www.youtube.com/watch?v=uno&t=1', miniatura: 'https://i2.ytimg.com/vi/uno/hqdefault.jpg' },
    ]);
  });

  it('se queda con los 10 más recientes', () => {
    const entrada = (n: number) => `<entry><id>${n}</id><title>E${n}</title><link rel="alternate" href="https://y/${n}"/><published>2027-01-${String(n).padStart(2, '0')}T12:00:00+00:00</published></entry>`;
    const ids = leerFeed(Array.from({ length: 15 }, (_, i) => entrada(i + 1)).join('')).map((e) => e.id);
    expect(ids).toEqual(['15', '14', '13', '12', '11', '10', '9', '8', '7', '6']);
  });

  it('omite lo incompleto y lo que no es un enlace seguro', () => {
    const entrada = (enlace: string, fecha: string) => `<entry><id>x</id><title>X</title><link rel="alternate" href="${enlace}"/><published>${fecha}</published></entry>`;
    expect(leerFeed(entrada('javascript:alert(1)', '2027-01-01T00:00:00Z') + entrada('https://y/1', 'ayer') + '<entry><title>Y</title></entry>')).toEqual([]);
    expect(leerFeed('<html><title>No es un feed</title></html>')).toEqual([]);
  });

  it('saca el canal del enlace; otro sitio no tiene canal', () => {
    expect(canalDe('https://www.youtube.com/channel/UCHXudmvU6djvgN0ZvgCqgHg')).toBe('UCHXudmvU6djvgN0ZvgCqgHg');
    expect(canalDe('https://www.ejemplo.org/channel/UCHXudmvU6djvgN0ZvgCqgHg')).toBeNull();
    expect(feedDe('UCx')).toBe('https://www.youtube.com/feeds/videos.xml?channel_id=UCx');
  });

  it('escribe la fecha con año', () => {
    expect(fechaConAnio(new Date(2027, 0, 15))).toBe('15 de enero de 2027');
  });
});

describe('fuentes como datos (spec 020)', () => {
  it('Aprende solo tiene el podcast, sin contenido ficticio', async () => {
    const db = await base();
    expect(await fuentesAprende(db)).toEqual([{ ...FUENTES[0], episodios: [], actualizado: null }]);
    expect(await db.todos("SELECT id FROM contenido WHERE tipo_contenido_codigo IN ('video', 'articulo', 'novedad') AND eliminado_en IS NULL")).toEqual([]);
  });

  it('las migraciones de Supabase dejan el mismo contenido que la semilla', async () => {
    const db = await base();
    const nube = await base();
    await nube.ejecutar("DELETE FROM contenido; DELETE FROM tipo_contenido WHERE codigo = 'fuente'");
    const carpeta = join(__dirname, '../supabase/migrations');
    for (const archivo of readdirSync(carpeta).sort()) {
      const sql = readFileSync(join(carpeta, archivo), 'utf8');
      for (const [s] of sql.matchAll(/^(insert into|update) public\.contenido\b[^;]*;|^insert into public\.tipo_contenido\b[^;]*'fuente'[^;]*;/gm)) await nube.ejecutar(s.replace('public.', ''));
    }
    const leer = async (d: Db) => [
      await d.todos('SELECT id, tipo_contenido_codigo, titulo, resumen, enlace, fuente, duracion_min, estado_publicacion, revisado_por FROM contenido WHERE eliminado_en IS NULL ORDER BY id'),
      await d.todos("SELECT codigo, etiqueta, orden FROM tipo_contenido WHERE codigo = 'fuente'"),
    ];
    expect(await leer(nube)).toEqual(await leer(db));
  });

  it('una fuente nueva o retirada en la nube llega al celular', async () => {
    const db = await base();
    await entrarConCuenta(db, cuentaDeAna());
    const s = crearServidor();
    const fila = { ...FUENTES[0], tipo_contenido_codigo: 'fuente', estado_publicacion: 'publicado', publicado_en: '2026-12-31' };
    s.poner('contenido', { ...fila, eliminado_en: '2027-01-12T15:00:00+00:00' });
    s.poner('contenido', { ...fila, id: 'fuente-nueva', titulo: 'Sitio nuevo', enlace: 'https://www.ejemplo.org' });
    expect((await sincronizar(db, s.conectar(ANA), ANA)).estado).toBe('ok');
    expect((await fuentesAprende(db)).map((f) => f.titulo)).toEqual(['Sitio nuevo']);
  });
});

describe('actualizar los episodios (spec 020)', () => {
  let db: Db;
  let pedidos: { url: string; init?: RequestInit }[];
  let red: (url: string) => Response | Promise<Response>;
  const pedir = (async (url: string, init?: RequestInit) => {
    pedidos.push({ url, init });
    return red(url);
  }) as typeof fetch;
  const conInternet = (url: string) => (url.includes('/feeds/') ? new Response(XML) : new Response(JPEG, { headers: { 'content-type': 'image/jpeg' } }));
  const sinInternet = () => Promise.reject(new TypeError('Network request failed'));
  const episodios = async () => (await fuentesAprende(db))[0].episodios;

  beforeEach(async () => {
    db = await base();
    pedidos = [];
    red = conInternet;
  });

  it('guarda los episodios con su miniatura y cuándo se actualizó, sin mandar cookies', async () => {
    expect(await actualizarFuentes(db, pedir, AHORA)).toBe(true);
    const [fuente] = await fuentesAprende(db);
    expect(fuente.actualizado).toBe('2027-01-16T10:00:00');
    expect(fuente.episodios.map((e) => [e.id, e.imagen])).toEqual([['yt:video:dos', 'data:image/jpeg;base64,/9gB/9k='], ['yt:video:uno', 'data:image/jpeg;base64,/9gB/9k=']]);
    expect(pedidos[0].url).toBe(feedDe(canalDe(FUENTES[0].enlace)!));
    expect(pedidos.every((p) => p.init?.credentials === 'omit')).toBe(true);
  });

  it('en menos de 6 horas no vuelve a pedir nada; después sí, sin repetir las miniaturas', async () => {
    await actualizarFuentes(db, pedir, AHORA);
    pedidos = [];
    expect(await actualizarFuentes(db, pedir, horasDespues(5.9))).toBe(false);
    expect(pedidos).toEqual([]);
    expect(await actualizarFuentes(db, pedir, horasDespues(6))).toBe(true);
    expect(pedidos).toHaveLength(1);
    expect((await episodios())[0].imagen).toBe('data:image/jpeg;base64,/9gB/9k=');
  });

  it.each<[string, () => Response | Promise<Response>]>([
    ['sin internet', sinInternet],
    ['con error del servidor', () => new Response(XML, { status: 500 })],
    ['con un feed vacío', () => new Response('<feed></feed>')],
    // En Android, expo/fetch entrega lo que alcanzó a llegar como si estuviera completo.
    ['con el feed a medias', () => new Response(XML.slice(0, XML.lastIndexOf('<entry>')))],
    ['con la descarga cortada', () => ({ ok: true, text: sinInternet }) as unknown as Response],
  ])('%s se conserva lo guardado y se intenta otra vez al volver', async (_, falla) => {
    await actualizarFuentes(db, pedir, AHORA);
    red = falla;
    expect(await actualizarFuentes(db, pedir, horasDespues(7))).toBe(false);
    expect(await episodios()).toHaveLength(2);
    expect((await fuentesAprende(db))[0].actualizado).toBe('2027-01-16T10:00:00');
    red = conInternet;
    expect(await actualizarFuentes(db, pedir, horasDespues(7))).toBe(true);
  });

  it.each<[string, () => Response | Promise<Response>]>([
    ['que falla', sinInternet], ['a medias', () => new Response(JPEG.slice(0, 3))], ['vacía', () => new Response(new Uint8Array())],
  ])('una miniatura %s no quita el episodio y se pide en la siguiente descarga', async (_, falla) => {
    red = (url) => (url.includes('/dos/') ? falla() : conInternet(url));
    await actualizarFuentes(db, pedir, AHORA);
    expect((await episodios()).map((e) => e.imagen)).toEqual([null, 'data:image/jpeg;base64,/9gB/9k=']);
    red = conInternet;
    await actualizarFuentes(db, pedir, horasDespues(6));
    expect((await episodios())[0].imagen).toBe('data:image/jpeg;base64,/9gB/9k=');
  });

  it('un reloj adelantado que después se corrige no detiene las actualizaciones', async () => {
    await actualizarFuentes(db, pedir, horasDespues(24 * 365));
    expect(await actualizarFuentes(db, pedir, AHORA)).toBe(true);
  });

  it('abrir dos veces seguidas descarga una sola vez y las dos se enteran', async () => {
    expect(await Promise.all([actualizarFuentes(db, pedir, AHORA), actualizarFuentes(db, pedir, AHORA)])).toEqual([true, true]);
    expect(pedidos.filter((p) => p.url.includes('/feeds/'))).toHaveLength(1);
  });

  it('una fuente que no es un canal no pide nada', async () => {
    await db.correr("UPDATE contenido SET enlace = 'https://www.ejemplo.org' WHERE id = ?", [FUENTES[0].id]);
    expect(await actualizarFuentes(db, pedir, AHORA)).toBe(false);
    expect(pedidos).toEqual([]);
  });
});
