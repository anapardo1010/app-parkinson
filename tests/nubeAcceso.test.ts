import type { SupabaseClient } from '@supabase/supabase-js';
import { confirmarCodigo, correoValido, limpiarCodigo, normalizarCorreo, pedirCodigo } from '@/data/nube/acceso';
import { clasificarError, MENSAJES } from '@/data/nube/errores';

/** Cliente simulado: solo lo que usa acceso.ts. */
function clienteSimulado(respuesta: { data?: unknown; error?: unknown }) {
  const auth = {
    signInWithOtp: jest.fn(async () => ({ data: {}, error: null, ...respuesta })),
    verifyOtp: jest.fn(async () => ({ data: { user: null, session: null }, error: null, ...respuesta })),
  };
  return { cliente: { auth } as unknown as SupabaseClient, auth };
}

const MINUTO = 60_000;

describe('datos que escribe la persona', () => {
  it('acepta el código pegado con espacios o guion', () => {
    expect(limpiarCodigo('123 456')).toBe('123456');
    expect(limpiarCodigo('123-456')).toBe('123456');
    expect(limpiarCodigo('1234567')).toBe('123456');
  });

  it('normaliza el correo y rechaza uno incompleto', () => {
    expect(normalizarCorreo('  Ana@Ejemplo.MX ')).toBe('ana@ejemplo.mx');
    expect(correoValido('ana@')).toBe(false);
    expect(correoValido('ana@ejemplo.mx')).toBe(true);
  });
});

describe('pedir y confirmar el código', () => {
  it('pide el código con el correo normalizado y crea la cuenta si no existe', async () => {
    const { cliente, auth } = clienteSimulado({});
    expect(await pedirCodigo(cliente, ' Ana@Ejemplo.mx')).toEqual({ ok: true });
    expect(auth.signInWithOtp).toHaveBeenCalledWith({ email: 'ana@ejemplo.mx', options: { shouldCreateUser: true } });
  });

  it('confirma con verifyOtp tipo email y devuelve el id de la cuenta', async () => {
    const { cliente, auth } = clienteSimulado({ data: { user: { id: 'uuid-1', email: 'ana@ejemplo.mx' }, session: {} } });
    expect(await confirmarCodigo(cliente, 'ana@ejemplo.mx', '123 456', Date.now())).toEqual({ ok: true, authId: 'uuid-1', correo: 'ana@ejemplo.mx' });
    expect(auth.verifyOtp).toHaveBeenCalledWith({ email: 'ana@ejemplo.mx', token: '123456', type: 'email' });
  });

  it('distingue código incorrecto de vencido por el tiempo desde el envío', async () => {
    const { cliente } = clienteSimulado({ error: { name: 'AuthApiError', code: 'otp_expired', status: 403 } });
    expect(await confirmarCodigo(cliente, 'ana@ejemplo.mx', '111111', Date.now() - 2 * MINUTO)).toEqual({ ok: false, error: 'codigo_incorrecto' });
    expect(await confirmarCodigo(cliente, 'ana@ejemplo.mx', '111111', Date.now() - 11 * MINUTO)).toEqual({ ok: false, error: 'codigo_vencido' });
  });

  it('sin internet al pedir el código', async () => {
    const { cliente } = clienteSimulado({ error: { name: 'AuthRetryableFetchError', status: 0 } });
    expect(await pedirCodigo(cliente, 'ana@ejemplo.mx')).toEqual({ ok: false, error: 'sin_internet' });
  });

  it('una excepción de red también es sin internet', async () => {
    const { cliente, auth } = clienteSimulado({});
    auth.signInWithOtp.mockRejectedValueOnce(new TypeError('Network request failed'));
    expect(await pedirCodigo(cliente, 'ana@ejemplo.mx')).toEqual({ ok: false, error: 'sin_internet' });
  });
});

describe('clasificar errores', () => {
  it.each([
    [{ status: 429 }, 'demasiados_intentos'],
    [{ code: 'over_email_send_rate_limit' }, 'demasiados_intentos'],
    [{ code: 'over_request_rate_limit' }, 'demasiados_intentos'],
    [{ code: 'email_address_invalid' }, 'correo_invalido'],
    [new TypeError('Failed to fetch'), 'sin_internet'],
    [{ name: 'AuthRetryableFetchError' }, 'sin_internet'],
    [new Error('algo raro'), 'desconocido'],
  ])('%p → %s', (error, esperado) => {
    expect(clasificarError(error)).toBe(esperado);
  });

  it('explica que el registro necesita internet una sola vez', () => {
    expect(MENSAJES.sin_internet.texto).toMatch(/una sola vez/);
  });

  it('cada mensaje tiene título y texto', () => {
    for (const m of Object.values(MENSAJES)) {
      expect(m.titulo.length).toBeGreaterThan(0);
      expect(m.texto.length).toBeGreaterThan(0);
    }
  });
});
