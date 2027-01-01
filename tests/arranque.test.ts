import { contactosDirectorio, prepararBase } from '@/data/repositorio';
import { ESQUEMA_V1, ESQUEMA_V3, ESQUEMA_V7, ESQUEMA_V8 } from '@/data/esquema';
import { idDosis } from '@/lib/id';
import type { Db } from '@/data/db/tipos';
import { crearDbPrueba } from './dbPrueba';

jest.mock('expo-crypto', () => {
  const nodeCrypto = jest.requireActual('crypto');
  return {
    randomUUID: () => nodeCrypto.randomUUID(),
    CryptoDigestAlgorithm: { SHA256: 'SHA-256' },
    digestStringAsync: async (_alg: string, texto: string) => nodeCrypto.createHash('sha256').update(texto).digest('hex'),
  };
});

const contar = async (db: Db, tabla: string) => (await db.primero<{ n: number }>(`SELECT COUNT(*) AS n FROM ${tabla}`))!.n;
const version = async (db: Db) => (await db.primero<{ user_version: number }>('PRAGMA user_version'))!.user_version;

describe('arranque de la base local (spec 005b)', () => {
  it('una base nueva no tiene personas', async () => {
    const db = await crearDbPrueba();
    await prepararBase(db);
    expect(await contar(db, 'usuario')).toBe(0);
    expect(await contar(db, 'paciente')).toBe(0);
    expect(await contar(db, 'registro_toma')).toBe(0);
    expect(await version(db)).toBe(9);
    expect(await db.primero('SELECT id FROM documento_legal WHERE id = ?', ['doc-aviso-v1'])).not.toBeNull();
    expect(await contar(db, 'medicamento')).toBeGreaterThan(0);
    expect(await contar(db, 'instrumento')).toBeGreaterThan(0);
    expect(await contar(db, 'estado_motor')).toBe(2);
  });

  it('prepararBase dos veces no duplica nada', async () => {
    const db = await crearDbPrueba();
    await prepararBase(db);
    const antes = await contar(db, 'medicamento');
    await prepararBase(db);
    expect(await contar(db, 'medicamento')).toBe(antes);
    expect(await version(db)).toBe(9);
  });

  it('una base de la versión 5 no recibe personas nuevas', async () => {
    const db = await crearDbPrueba();
    await db.ejecutar(ESQUEMA_V1);
    await db.ejecutar(ESQUEMA_V3);
    await db.ejecutar('PRAGMA user_version = 5');
    await prepararBase(db);
    expect(await contar(db, 'usuario')).toBe(0);
    expect(await version(db)).toBe(9);
  });

  it('una base de la versión 6 anota en la cola lo que ya se había registrado, con el id nuevo de la dosis (spec 005c)', async () => {
    const db = await crearDbPrueba();
    await prepararBase(db);
    await db.ejecutar('DROP TABLE cola_envio; DROP TABLE estado_sincronizacion; PRAGMA user_version = 6');
    const h = '33333333-3333-4333-8333-333333333333';
    await db.ejecutar(`
      INSERT INTO usuario (id, auth_id, nombre) VALUES ('ana', 'ana', 'Ana');
      INSERT INTO paciente (id, usuario_id, nombre_preferido) VALUES ('pac', 'ana', 'Ana');
      INSERT INTO prescripcion (id, paciente_id, medicamento_id, dosis_cantidad, unidad_codigo, fecha_inicio, registrado_por)
        VALUES ('pre', 'pac', 'med-levodopa', 1, 'tableta', '2026-12-30', 'ana');
      INSERT INTO horario_toma (id, paciente_id, prescripcion_id, hora) VALUES ('${h}', 'pac', 'pre', '08:00');
      INSERT INTO dosis_programada (id, paciente_id, horario_toma_id, fecha_hora_programada) VALUES ('dos-${h}-2026-12-31', 'pac', '${h}', '2026-12-31T08:00');
      INSERT INTO registro_toma (id, paciente_id, dosis_programada_id, estado_toma_codigo, registrado_por, fuente)
        VALUES ('reg', 'pac', 'dos-${h}-2026-12-31', 'tomada', 'ana', 'paciente');`);
    await prepararBase(db);
    const id = idDosis(h, '2026-12-31T08:00');
    expect(await db.primero('SELECT dosis_programada_id AS d FROM registro_toma')).toEqual({ d: id });
    const cola = await db.todos<{ tabla: string; registro_id: string; carga: string }>('SELECT tabla, registro_id, carga FROM cola_envio ORDER BY id');
    expect(cola.map((r) => [r.tabla, r.registro_id])).toEqual([
      ['prescripcion', 'pre'], ['horario_toma', h], ['dosis_programada', id], ['registro_toma', 'reg'],
    ]);
    expect(JSON.parse(cola[3].carga).dosis_programada_id).toBe(id);
    await prepararBase(db);
    expect(await contar(db, 'cola_envio')).toBe(4);
  });

  it('de la versión 7 a la 8 conserva la cola y agrega el descarte', async () => {
    const db = await crearDbPrueba();
    await prepararBase(db);
    await db.ejecutar('ALTER TABLE cola_envio DROP COLUMN descartado_en; PRAGMA user_version = 7');
    await db.correr("INSERT INTO cola_envio (usuario_id, tabla, registro_id, operacion, carga, creado_en) VALUES ('u', 'cita', 'c', 'insertar', '{}', 'x')");
    await prepararBase(db);
    expect(await version(db)).toBe(9);
    expect(await db.todos('SELECT registro_id, descartado_en FROM cola_envio')).toEqual([{ registro_id: 'c', descartado_en: null }]);
  });

  it('de la versión 8 a la 9 retira los contactos ficticios sin borrarlos, pone los reales y conserva los reportes (spec 014)', async () => {
    const db = await crearDbPrueba();
    await db.ejecutar(ESQUEMA_V1);
    await db.ejecutar(ESQUEMA_V3);
    await db.ejecutar(ESQUEMA_V7);
    await db.ejecutar(ESQUEMA_V8);
    await db.ejecutar(`
      INSERT INTO categoria_directorio (codigo, etiqueta) VALUES ('hospital', 'Hospitales');
      INSERT INTO contacto_directorio (id, categoria_codigo, nombre, estado_publicacion) VALUES ('dir-1', 'hospital', '[Instituto]', 'publicado');
      INSERT INTO reporte_contacto (id, contacto_id, comentario) VALUES ('rep', 'dir-1', 'x');
      PRAGMA user_version = 8`);
    await prepararBase(db);
    expect(await version(db)).toBe(9);
    expect(await db.todos("SELECT id FROM contacto_directorio WHERE id LIKE 'dir-_' AND eliminado_en IS NOT NULL")).toEqual([{ id: 'dir-1' }]);
    expect((await contactosDirectorio(db, 'PUE')).length).toBe(5);
    expect(await db.todos('SELECT id, contacto_id, comentario, estado_codigo FROM reporte_contacto')).toEqual([{ id: 'rep', contacto_id: 'dir-1', comentario: 'x', estado_codigo: null }]);
    // La app se cerró antes de anotar la versión: al abrir otra vez no falla ni duplica.
    const antes = await contar(db, 'contacto_directorio');
    await db.ejecutar('PRAGMA user_version = 8');
    await prepararBase(db);
    expect(await contar(db, 'contacto_directorio')).toBe(antes);
    expect(await contar(db, 'reporte_contacto')).toBe(1);
  });
});
