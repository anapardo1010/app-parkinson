import { File, Paths } from 'expo-file-system';
import { generarWav, TipoSonido } from './sonido';

const pendientes = new Map<TipoSonido, Promise<string>>();

/**
 * Celular: guarda el WAV generado en la caché (se calcula una sola vez) y devuelve su dirección.
 * Si se pide dos veces a la vez (precarga y pantalla), las dos esperan el mismo cálculo.
 */
export function uriDeSonido(tipo: TipoSonido): Promise<string> {
  let pendiente = pendientes.get(tipo);
  if (!pendiente) {
    pendiente = (async () => {
      const archivo = new File(Paths.cache, `calma-${tipo}-v1.wav`);
      if (!archivo.exists) {
        archivo.create({ overwrite: true });
        await archivo.write(generarWav(tipo));
      }
      return archivo.uri;
    })();
    pendiente.catch(() => pendientes.delete(tipo));
    pendientes.set(tipo, pendiente);
  }
  return pendiente;
}

/** Prepara el sonido sin tocarlo, para que después empiece al instante. */
export function precargarSonido(tipo: TipoSonido) {
  uriDeSonido(tipo).catch(() => {});
}
