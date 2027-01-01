import type { Db } from '@/data/db/tipos';
import { Episodio, Fuente, fuentesAprende, guardarEpisodios } from '@/data/repositorio';
import { momentoLocal } from '@/lib/fechas';
import { canalDe, feedDe, leerFeed } from './feed';

/* ============ Actualizar los episodios al abrir Aprende (spec 020) ============ */

const CADA_MS = 6 * 3600_000;
const ESPERA_MS = 15_000;

/* En Android, si la conexión se corta a la mitad, `fetch` entrega lo que llegó como si estuviera completo: por eso cada
 * lector revisa que su contenido termine como debe. */

/** Descarga sin cookies ni datos de la persona. El tiempo límite también cubre la lectura del contenido. */
async function descargar<T>(pedir: typeof fetch, url: string, leer: (r: Response) => Promise<T>): Promise<T> {
  const control = new AbortController();
  const limite = setTimeout(() => control.abort(), ESPERA_MS);
  try {
    const r = await pedir(url, { credentials: 'omit', signal: control.signal });
    if (!r.ok) throw new Error(`Respuesta ${r.status}`);
    return await leer(r);
  } finally {
    clearTimeout(limite);
  }
}

async function feedCompleto(r: Response) {
  const xml = await r.text();
  if (!/<\/feed>\s*$/.test(xml)) throw new Error('Feed incompleto');
  return xml;
}

/** La miniatura como texto, para guardarla en la base y verla sin internet. */
async function imagen(r: Response) {
  const bytes = new Uint8Array(await r.arrayBuffer());
  const n = bytes.length;
  const completa = n > 4 && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[n - 2] === 0xff && bytes[n - 1] === 0xd9; // inicio y fin de un JPEG
  if (!completa) throw new Error('Miniatura incompleta');
  let binario = '';
  for (const b of bytes) binario += String.fromCharCode(b);
  return `data:image/jpeg;base64,${btoa(binario)}`;
}

async function actualizarFuente(db: Db, pedir: typeof fetch, ahora: Date, fuente: Fuente) {
  const canal = canalDe(fuente.enlace);
  if (!canal) return false;
  // Valor absoluto: si el reloj estuvo adelantado, la fecha guardada queda en el futuro.
  if (fuente.actualizado && Math.abs(ahora.getTime() - new Date(fuente.actualizado).getTime()) < CADA_MS) return false;
  try {
    const leidos = leerFeed(await descargar(pedir, feedDe(canal), feedCompleto));
    if (!leidos.length) return false;
    const guardadas = new Map(fuente.episodios.map((e) => [e.miniatura, e.imagen]));
    const episodios: Episodio[] = await Promise.all(
      leidos.map(async (e) => ({
        ...e,
        imagen: e.miniatura && (guardadas.get(e.miniatura) ?? (await descargar(pedir, e.miniatura, imagen).catch(() => null))),
      })),
    );
    await guardarEpisodios(db, fuente.id, episodios, momentoLocal(ahora));
    return true;
  } catch {
    return false; // sin internet o con una respuesta inservible: sigue lo guardado
  }
}

const enCurso = new WeakMap<Db, Promise<boolean>>();

/** Cierto si guardó episodios. Si ya hay una descarga en curso, espera esa misma. */
export function actualizarFuentes(db: Db, pedir: typeof fetch = fetch, ahora = new Date()): Promise<boolean> {
  const actual = enCurso.get(db);
  if (actual) return actual;
  const nueva = (async () => {
    const hechas = await Promise.all((await fuentesAprende(db)).map((f) => actualizarFuente(db, pedir, ahora, f)));
    return hechas.includes(true);
  })().finally(() => enCurso.delete(db));
  enCurso.set(db, nueva);
  return nueva;
}
