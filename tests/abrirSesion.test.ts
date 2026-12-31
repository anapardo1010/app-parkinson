import { abrirSesion } from '@/session/abrirSesion';
import { prepararBase } from '@/data/repositorio';
import type { Db } from '@/data/db/tipos';
import { crearDbPrueba } from './dbPrueba';

const ANA = '11111111-1111-4111-8111-111111111111';

describe('abrir la app', () => {
  let db: Db;
  beforeEach(async () => {
    db = await crearDbPrueba();
    await prepararBase(db);
    await db.correr('INSERT INTO usuario (id, auth_id, nombre) VALUES (?, ?, ?)', [ANA, ANA, 'Ana']);
  });

  it('sin internet entra con la base local aunque Supabase no pueda renovar la sesión', async () => {
    const r = await abrirSesion(db, {
      leerUsuarioActivo: async () => ANA,
      sesionNube: async () => { throw new TypeError('Network request failed'); },
    });
    expect(r).toEqual({ usuarioId: ANA, authId: null, correo: null });
  });

  it('con sesión de Supabase y sin cuenta local, la persona sigue en el registro', async () => {
    const r = await abrirSesion(db, {
      leerUsuarioActivo: async () => null,
      sesionNube: async () => ({ id: 'otro', email: 'b@ejemplo.test' }),
    });
    expect(r).toEqual({ usuarioId: null, authId: 'otro', correo: 'b@ejemplo.test' });
  });

  it('un usuario activo que ya no existe en la base no entra', async () => {
    const r = await abrirSesion(db, { leerUsuarioActivo: async () => 'desconocido', sesionNube: async () => null });
    expect(r.usuarioId).toBeNull();
  });

  it('si la sesión de la nube es de otra cuenta, gana la de la nube', async () => {
    const r = await abrirSesion(db, {
      leerUsuarioActivo: async () => ANA,
      sesionNube: async () => ({ id: 'otro', email: 'b@ejemplo.test' }),
    });
    expect(r.usuarioId).toBeNull();
    expect(r.authId).toBe('otro');
  });
});

describe('abrir la app con una red lenta (revisión I-1)', () => {
  it('si Supabase tarda en renovar la sesión, entra con la base local sin esperar', async () => {
    const db = await crearDbPrueba();
    await prepararBase(db);
    await db.correr('INSERT INTO usuario (id, auth_id, nombre) VALUES (?, ?, ?)', [ANA, ANA, 'Ana']);
    const inicio = Date.now();
    const r = await abrirSesion(db, { leerUsuarioActivo: async () => ANA, sesionNube: () => new Promise(() => {}), esperaMs: 50 });
    expect(r.usuarioId).toBe(ANA);
    expect(Date.now() - inicio).toBeLessThan(1000);
  });
});
