/** Decisiones del registro (spec 005b), aparte de las pantallas para poder probarlas. */

/** A dónde va la persona cuando ya se sabe si su cuenta existe en la nube. */
export function siguientePaso(e: { hayCuenta: boolean; pacientes: number; rol: 'paciente' | 'acompanante' | null }) {
  if (e.hayCuenta) return e.pacientes > 0 ? '/registro/bajando' : '/unirse';
  return e.rol ? '/consentimiento' : '/registro/rol';
}

/**
 * Si el código ya se confirmó para este correo (y luego falló la red), no se vuelve a verificar:
 * Supabase ya lo gastó y respondería "código incorrecto".
 */
export function necesitaVerificar(sesion: { authId: string | null; correoSesion: string | null }, correo: string) {
  return !(sesion.authId && sesion.correoSesion === correo);
}
