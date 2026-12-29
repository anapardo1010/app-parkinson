import { generarWav, TipoSonido } from './sonido';

const creados = new Map<TipoSonido, string>();

/** Navegador: el WAV generado se sirve como blob en memoria. */
export async function uriDeSonido(tipo: TipoSonido): Promise<string> {
  let uri = creados.get(tipo);
  if (!uri) {
    const bytes = generarWav(tipo);
    uri = URL.createObjectURL(new Blob([bytes.buffer as ArrayBuffer], { type: 'audio/wav' }));
    creados.set(tipo, uri);
  }
  return uri;
}

/** Prepara el sonido sin tocarlo, para que después empiece al instante. */
export function precargarSonido(tipo: TipoSonido) {
  uriDeSonido(tipo).catch(() => {});
}
