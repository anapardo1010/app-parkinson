import type { SupabaseClient } from '@supabase/supabase-js';
import { clasificarError, ErrorAcceso } from './errores';

/* ============ Entrar con correo y código de 6 dígitos (Supabase Auth, sin contraseña) ============ */

/** Segundos que espera "Reenviar código" (igual que el panel de Supabase). */
export const ESPERA_REENVIO_S = 60;

export const normalizarCorreo = (texto: string) => texto.trim().toLowerCase();

export const correoValido = (texto: string) => /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(normalizarCorreo(texto));

/** Deja solo los primeros 6 dígitos: así funciona pegar "123 456" o "123-456". */
export const limpiarCodigo = (texto: string) => texto.replace(/\D/g, '').slice(0, 6);

type Fallo = { ok: false; error: ErrorAcceso };

export async function pedirCodigo(c: SupabaseClient, correo: string): Promise<{ ok: true } | Fallo> {
  try {
    const { error } = await c.auth.signInWithOtp({ email: normalizarCorreo(correo), options: { shouldCreateUser: true } });
    return error ? { ok: false, error: clasificarError(error) } : { ok: true };
  } catch (e) {
    return { ok: false, error: clasificarError(e) };
  }
}

export async function confirmarCodigo(
  c: SupabaseClient, correo: string, codigo: string, enviadoEn: number,
): Promise<{ ok: true; authId: string; correo: string } | Fallo> {
  const email = normalizarCorreo(correo);
  try {
    const { data, error } = await c.auth.verifyOtp({ email, token: limpiarCodigo(codigo), type: 'email' });
    if (error) return { ok: false, error: clasificarError(error, { enviadoEn }) };
    if (!data.user) return { ok: false, error: 'desconocido' };
    return { ok: true, authId: data.user.id, correo: data.user.email ?? email };
  } catch (e) {
    return { ok: false, error: clasificarError(e, { enviadoEn }) };
  }
}
