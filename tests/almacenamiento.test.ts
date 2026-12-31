import { almacenamiento } from '@/data/nube/almacenamiento';
import { guardarUsuarioActivo, leerUsuarioActivo } from '@/session/usuarioActivo';

const mockGuardado = new Map<string, string>();
jest.mock('expo-secure-store', () => ({
  getItemAsync: async (k: string) => mockGuardado.get(k) ?? null,
  setItemAsync: async (k: string, v: string) => void mockGuardado.set(k, v),
  deleteItemAsync: async (k: string) => void mockGuardado.delete(k),
}));


beforeEach(() => mockGuardado.clear());

describe('almacenamiento seguro de la sesión', () => {
  it('guarda un valor largo en trozos y lo lee igual', async () => {
    const largo = 'x'.repeat(1500) + 'y'.repeat(1500) + 'z'.repeat(1000);
    await almacenamiento.setItem('sb-tulipan-auth-token', largo);
    expect([...mockGuardado.keys()].filter((k) => k.startsWith('sb-tulipan-auth-token.'))).toHaveLength(4); // .n + 3 trozos
    expect(Math.max(...[...mockGuardado.values()].map((v) => v.length))).toBeLessThanOrEqual(1800);
    expect(await almacenamiento.getItem('sb-tulipan-auth-token')).toBe(largo);
  });

  it('un valor más corto reemplaza al largo sin dejar trozos sobrantes', async () => {
    await almacenamiento.setItem('k', 'a'.repeat(4000));
    await almacenamiento.setItem('k', 'corto');
    expect(await almacenamiento.getItem('k')).toBe('corto');
    expect(mockGuardado.size).toBe(2);
  });

  it('removeItem quita todos los trozos', async () => {
    await almacenamiento.setItem('k', 'a'.repeat(4000));
    await almacenamiento.removeItem('k');
    expect(mockGuardado.size).toBe(0);
    expect(await almacenamiento.getItem('k')).toBeNull();
  });

  it('convierte caracteres que SecureStore no acepta en la clave', async () => {
    await almacenamiento.setItem('sb:auth/token', 'v');
    expect([...mockGuardado.keys()].every((k) => /^[A-Za-z0-9._-]+$/.test(k))).toBe(true);
    expect(await almacenamiento.getItem('sb:auth/token')).toBe('v');
  });
});

describe('usuario activo (para abrir sin internet)', () => {
  it('se guarda, se lee y null lo borra', async () => {
    expect(await leerUsuarioActivo()).toBeNull();
    await guardarUsuarioActivo('u1');
    expect(await leerUsuarioActivo()).toBe('u1');
    await guardarUsuarioActivo(null);
    expect(await leerUsuarioActivo()).toBeNull();
  });
});
