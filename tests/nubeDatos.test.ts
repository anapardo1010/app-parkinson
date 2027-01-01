import type { SupabaseClient } from '@supabase/supabase-js';
import { buscarCuenta } from '@/data/nube/cuenta';
import { clasificarRespuesta } from '@/data/nube/datos';
import { clasificarError, ErrorNube } from '@/data/nube/errores';
import { crearNubeSimulada } from './nubeSimulada';

jest.mock('expo-crypto', () => ({ randomUUID: () => 'x' }));

const tipo = (status: number, code = '', message = 'm') => clasificarRespuesta({ status, error: { code, message } }).tipo;

describe('respuestas de Supabase (spec 005c)', () => {
  it('distingue sin red, falla pasajera y rechazo', () => {
    expect(tipo(0, '', 'TypeError: Failed to fetch')).toBe('sin_internet');
    expect(tipo(503)).toBe('temporal');
    expect(tipo(401, 'PGRST301')).toBe('temporal');
    // La app es más nueva que la base: falta aplicar una migración. No es culpa del registro (spec 022).
    expect(tipo(400, '42703')).toBe('temporal');
    expect(tipo(400, 'PGRST204')).toBe('temporal');
    expect(tipo(500, '57014')).toBe('temporal');
    expect(tipo(403, '42501')).toBe('rechazo');
    expect(tipo(409, '23503')).toBe('rechazo');
    expect(tipo(400, '23514')).toBe('rechazo');
  });
  it('PostgREST devuelve la falla de red como texto: también es "sin internet"', () => {
    expect(clasificarError({ code: '', message: 'TypeError: Failed to fetch' })).toBe('sin_internet');
    expect(clasificarError({ code: '42501', message: 'permission denied' })).toBe('desconocido');
  });
  it('una cuenta bloqueada responde vacío: no se confunde con un registro sin terminar', async () => {
    const { cliente, rpc } = crearNubeSimulada();
    rpc.mockResolvedValueOnce({ data: true, error: null });
    await expect(buscarCuenta(cliente as SupabaseClient, 'ana')).rejects.toEqual(new ErrorNube('cuenta_bloqueada'));
    expect(rpc).toHaveBeenCalledWith('cuenta_bloqueada');
  });
});
