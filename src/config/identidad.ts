/** Textos de identidad de la app. El nombre debe coincidir con `app.json` (lo verifica una prueba). */
export const NOMBRE_APP = 'Tulipán';
export const SUBTITULO_APP = 'Parkinson día a día';

/** PROVISIONAL: lo confirma la revisión legal (spec 013). */
export const RESPONSABLE_DATOS = 'Araliz López Pintor';

export function textoVersion(version?: string | null): string {
  return version || 'No disponible';
}
