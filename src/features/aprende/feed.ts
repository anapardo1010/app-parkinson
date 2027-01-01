import { momentoLocal } from '@/lib/fechas';

/* ============ Feed público de un canal de YouTube (spec 020) ============ */

/** Lo que dice el feed. `miniatura` es su dirección en internet. */
export type EpisodioFeed = { id: string; titulo: string; publicado_en: string; enlace: string; miniatura: string | null };

const MAXIMO = 10;

/** El id del canal sale de su enlace: https://www.youtube.com/channel/UC… Nulo si la fuente es otro tipo de sitio. */
export const canalDe = (enlace: string | null) => enlace?.match(/^https:\/\/www\.youtube\.com\/channel\/(UC[\w-]+)/)?.[1] ?? null;

/** Es público: no pide llave ni cuenta. */
export const feedDe = (canal: string) => `https://www.youtube.com/feeds/videos.xml?channel_id=${canal}`;

const SIGNOS: Record<string, string> = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'" };

const texto = (xml: string) =>
  xml
    .replace(/&(?:#x([\da-f]+)|#(\d+)|(\w+));/gi, (todo, hex, dec, nombre) =>
      nombre ? SIGNOS[nombre] ?? todo : String.fromCodePoint(hex ? parseInt(hex, 16) : Number(dec)))
    .replace(/\s+/g, ' ')
    .trim();

/** React Native no trae un lector de XML. El formato del feed es fijo, así que basta con buscar sus etiquetas. */
export function leerFeed(xml: string): EpisodioFeed[] {
  const episodios: (EpisodioFeed & { momento: number })[] = [];
  for (const [, entrada] of xml.matchAll(/<entry>([\s\S]*?)<\/entry>/g)) {
    const buscar = (patron: RegExp) => texto(entrada.match(patron)?.[1] ?? '');
    const id = buscar(/<id>([\s\S]*?)<\/id>/);
    const titulo = buscar(/<title>([\s\S]*?)<\/title>/);
    const enlace = buscar(/<link rel="alternate" href="([^"]*)"/);
    const miniatura = buscar(/<media:thumbnail url="([^"]*)"/);
    const fecha = new Date(buscar(/<published>([\s\S]*?)<\/published>/));
    if (!id || !titulo || !enlace.startsWith('https://') || Number.isNaN(fecha.getTime())) continue;
    episodios.push({
      id, titulo, publicado_en: momentoLocal(fecha), enlace, miniatura: miniatura.startsWith('https://') ? miniatura : null, momento: fecha.getTime(),
    });
  }
  return episodios.sort((a, b) => b.momento - a.momento).slice(0, MAXIMO).map(({ momento: _, ...e }) => e);
}
