/** Errores al entrar con el correo, en lenguaje claro (spec 005b). */

export type ErrorAcceso =
  | 'sin_internet'
  | 'codigo_incorrecto'
  | 'codigo_vencido'
  | 'demasiados_intentos'
  | 'correo_invalido'
  | 'desconocido';

export const MENSAJES: Record<ErrorAcceso, { titulo: string; texto: string }> = {
  sin_internet: {
    titulo: 'Sin conexión a internet',
    texto: 'Para registrarse necesita internet una sola vez. Revise su conexión e intente de nuevo.',
  },
  codigo_incorrecto: {
    titulo: 'El código no coincide',
    texto: 'Revise los 6 números del correo y escríbalos de nuevo.',
  },
  codigo_vencido: {
    titulo: 'El código ya venció',
    texto: 'Cada código dura 10 minutos. Toque "Reenviar código" para recibir uno nuevo.',
  },
  demasiados_intentos: {
    titulo: 'Demasiados intentos',
    texto: 'Espere unos minutos y vuelva a intentarlo.',
  },
  correo_invalido: {
    titulo: 'Revise su correo',
    texto: 'Parece que al correo le falta algo. Debe verse como nombre@ejemplo.com.',
  },
  desconocido: {
    titulo: 'Algo salió mal',
    texto: 'No pudimos completar este paso. Intente de nuevo en un momento.',
  },
};

/** Supabase usa el mismo código para un código incorrecto y uno vencido: se distinguen por el tiempo. */
export const VIGENCIA_CODIGO_MS = 10 * 60_000;

type Forma = { name?: unknown; code?: unknown; status?: unknown; message?: unknown };

export function clasificarError(e: unknown, opciones: { enviadoEn?: number; ahora?: number } = {}): ErrorAcceso {
  const f = (typeof e === 'object' && e !== null ? e : {}) as Forma;
  const mensaje = typeof f.message === 'string' ? f.message : '';
  if (f.name === 'AuthRetryableFetchError' || (e instanceof TypeError && /fetch|network/i.test(mensaje))) return 'sin_internet';
  if (f.status === 429 || f.code === 'over_email_send_rate_limit' || f.code === 'over_request_rate_limit') return 'demasiados_intentos';
  if (f.code === 'email_address_invalid' || f.code === 'validation_failed') return 'correo_invalido';
  if (f.code === 'otp_expired' || f.code === 'invalid_credentials') {
    const { enviadoEn, ahora = Date.now() } = opciones;
    return enviadoEn !== undefined && ahora - enviadoEn > VIGENCIA_CODIGO_MS ? 'codigo_vencido' : 'codigo_incorrecto';
  }
  return 'desconocido';
}

/** Error de una consulta a la nube, ya clasificado para mostrarlo con MENSAJES. */
export class ErrorNube extends Error {
  constructor(public tipo: ErrorAcceso) {
    super(MENSAJES[tipo].titulo);
    this.name = 'ErrorNube';
  }
}

/** Devuelve los datos o lanza ErrorNube. Sirve para respuestas { data, error } de Supabase. */
export function datosOError<T>(r: { data: T; error: unknown }): T {
  if (r.error) throw new ErrorNube(clasificarError(r.error));
  return r.data;
}
