/**
 * Teléfono de la persona con Parkinson, para que su acompañante le llame desde un aviso (spec 015).
 * Se guarda solo con números: 10 dígitos (México) o con lada internacional (+ y de 11 a 15 dígitos).
 * Devuelve null si está vacío y lanza un error si no parece un teléfono.
 */
export function limpiarTelefono(texto: string): string | null {
  const limpio = texto.trim();
  if (!limpio) return null;
  const internacional = limpio.startsWith('+');
  const digitos = limpio.replace(/\D/g, '');
  if (/[^\d\s()+.-]/.test(limpio) || (internacional ? digitos.length < 11 || digitos.length > 15 : digitos.length !== 10)) {
    throw new Error('Escriba un teléfono de 10 números, por ejemplo 222 123 4567.');
  }
  return internacional ? `+${digitos}` : digitos;
}

/** Cómo se lee en pantalla: 222 123 4567. */
export function telefonoLegible(telefono: string): string {
  return /^\d{10}$/.test(telefono) ? `${telefono.slice(0, 3)} ${telefono.slice(3, 6)} ${telefono.slice(6)}` : telefono;
}
