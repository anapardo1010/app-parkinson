import { almacenamiento } from '@/data/nube/almacenamiento';

/**
 * Quién usó la app por última vez en este celular. Se guarda aparte de la sesión de Supabase para que la app
 * abra con la base local aunque no haya internet para renovar la sesión (constitución §6).
 */
const CLAVE = 'tulipan.usuario';

export const leerUsuarioActivo = () => almacenamiento.getItem(CLAVE);

export async function guardarUsuarioActivo(id: string | null) {
  if (id) await almacenamiento.setItem(CLAVE, id);
  else await almacenamiento.removeItem(CLAVE);
}
