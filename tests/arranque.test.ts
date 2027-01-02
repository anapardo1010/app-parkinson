import { citasProximas, contactosDirectorio, contenidoCalma, fuentesAprende, prepararBase } from '@/data/repositorio';
import { COLUMNAS_V9, ESQUEMA_V1, ESQUEMA_V3, ESQUEMA_V7, ESQUEMA_V8 } from '@/data/esquema';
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
    expect(await version(db)).toBe(13);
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
    expect(await version(db)).toBe(13);
  });

  it('una base de la versión 5 no recibe personas nuevas', async () => {
    const db = await crearDbPrueba();
    await db.ejecutar(ESQUEMA_V1);
    await db.ejecutar(ESQUEMA_V3);
    await db.ejecutar('PRAGMA user_version = 5');
    await prepararBase(db);
    expect(await contar(db, 'usuario')).toBe(0);
    expect(await version(db)).toBe(13);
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

  it('de la versión 7 a la actual conserva la cola y agrega el descarte', async () => {
    const db = await crearDbPrueba();
    await prepararBase(db);
    await db.ejecutar('ALTER TABLE cola_envio DROP COLUMN descartado_en; PRAGMA user_version = 7');
    await db.correr("INSERT INTO cola_envio (usuario_id, tabla, registro_id, operacion, carga, creado_en) VALUES ('u', 'cita', 'c', 'insertar', '{}', 'x')");
    await prepararBase(db);
    expect(await version(db)).toBe(13);
    expect(await db.todos('SELECT registro_id, descartado_en FROM cola_envio')).toEqual([{ registro_id: 'c', descartado_en: null }]);
  });

  it.each([['completa', ''], ['cortada a la mitad', 'ALTER TABLE medicamento ADD COLUMN paciente_id TEXT REFERENCES paciente(id);']])(
    'de la versión 8 a la actual (%s) conserva lo registrado y actualiza el catálogo (spec 022)', async (_, aMedias) => {
      const db = await crearDbPrueba();
      await db.ejecutar(ESQUEMA_V1);
      await db.ejecutar(ESQUEMA_V3);
      await db.ejecutar(ESQUEMA_V7);
      await db.ejecutar(ESQUEMA_V8);
      await db.ejecutar(`PRAGMA user_version = 8; ${aMedias}
        INSERT INTO medicamento (id, nombre_generico, presentacion) VALUES ('med-rasagilina', 'Rasagilina', '1 mg');
        INSERT INTO unidad_dosis (codigo, etiqueta) VALUES ('tableta', 'tableta');
        INSERT INTO usuario (id, auth_id, nombre) VALUES ('ana', 'ana', 'Ana');
        INSERT INTO paciente (id, usuario_id, nombre_preferido) VALUES ('pac', 'ana', 'Ana');
        INSERT INTO prescripcion (id, paciente_id, medicamento_id, dosis_cantidad, unidad_codigo, fecha_inicio) VALUES ('pre', 'pac', 'med-rasagilina', 1, 'tableta', '2026-12-30');`);
      await prepararBase(db);
      expect(await version(db)).toBe(13);
      expect(await contar(db, 'prescripcion')).toBe(1);
      expect(await db.primero("SELECT nombre_comercial, es_parkinson, paciente_id FROM medicamento WHERE id = 'med-rasagilina'"))
        .toEqual({ nombre_comercial: 'Azilect', es_parkinson: 1, paciente_id: null });
      expect(await db.todos('SELECT especialidad_otra FROM cita')).toEqual([]);
    });

  it('de la 8 a la actual vuelve a pedir las citas y separa lo que otra persona escribió (spec 022)', async () => {
    const db = await crearDbPrueba();
    for (const e of [ESQUEMA_V1, ESQUEMA_V3, ESQUEMA_V7, ESQUEMA_V8]) await db.ejecutar(e);
    // La versión 8 bajaba lo escrito con una app más nueva sin saber de quién era ni la especialidad.
    await db.ejecutar(`PRAGMA user_version = 8;
      INSERT INTO unidad_dosis (codigo, etiqueta) VALUES ('tableta', 'tableta');
      INSERT INTO usuario (id, auth_id, nombre) VALUES ('ana', 'ana', 'Ana');
      INSERT INTO paciente (id, usuario_id, nombre_preferido) VALUES ('pac', 'ana', 'Ana');
      INSERT INTO medicamento (id, nombre_generico) VALUES ('11111111-1111-4111-8111-111111111111', 'En uso'), ('22222222-2222-4222-8222-222222222222', 'De nadie');
      INSERT INTO prescripcion (id, paciente_id, medicamento_id, dosis_cantidad, unidad_codigo, fecha_inicio)
        VALUES ('pre', 'pac', '11111111-1111-4111-8111-111111111111', 1, 'tableta', '2026-12-30');
      INSERT INTO cita (id, paciente_id, fecha_hora) VALUES ('cit', 'pac', '2030-01-04T10:00');
      INSERT INTO estado_sincronizacion (tabla, paciente_id, ultimo_visto) VALUES ('cita', 'pac', 'x'), ('prescripcion', 'pac', 'x');`);
    await prepararBase(db);
    expect(await db.todos('SELECT tabla FROM estado_sincronizacion')).toEqual([{ tabla: 'prescripcion' }]);
    expect(await db.todos("SELECT nombre_generico, paciente_id FROM medicamento WHERE id NOT LIKE 'med-%'")).toEqual([{ nombre_generico: 'En uso', paciente_id: 'pac' }]);
    // Mientras vuelve a bajar, la cita no se muestra sin título.
    expect((await citasProximas(db, 'ana', 'pac'))[0].especialidad).toBe('Cita médica');
  });

  it('de la versión 9 a la actual retira los contactos ficticios sin borrarlos, pone los reales y conserva los reportes (spec 014)', async () => {
    const db = await crearDbPrueba();
    await db.ejecutar(ESQUEMA_V1);
    await db.ejecutar(ESQUEMA_V3);
    await db.ejecutar(ESQUEMA_V7);
    await db.ejecutar(ESQUEMA_V8);
    for (const [tabla, columna, definicion] of COLUMNAS_V9) await db.ejecutar(`ALTER TABLE ${tabla} ADD COLUMN ${columna} ${definicion}`);
    await db.ejecutar(`
      INSERT INTO categoria_directorio (codigo, etiqueta) VALUES ('hospital', 'Hospitales');
      INSERT INTO contacto_directorio (id, categoria_codigo, nombre, estado_publicacion) VALUES ('dir-1', 'hospital', '[Instituto]', 'publicado');
      INSERT INTO reporte_contacto (id, contacto_id, comentario) VALUES ('rep', 'dir-1', 'x');
      INSERT INTO usuario (id, auth_id, nombre) VALUES ('ana', 'ana', 'Ana');
      INSERT INTO paciente (id, usuario_id, nombre_preferido) VALUES ('pac', 'ana', 'Ana');
      INSERT INTO medicamento (id, nombre_generico, paciente_id) VALUES ('propio', 'Aspirina', 'pac');
      INSERT INTO cita (id, paciente_id, fecha_hora, especialidad_otra) VALUES ('cit', 'pac', '2030-01-04T10:00', 'Cardiología');
      INSERT INTO estado_sincronizacion (tabla, paciente_id, ultimo_visto) VALUES ('cita', 'pac', 'x');
      PRAGMA user_version = 9`);
    await prepararBase(db);
    expect(await version(db)).toBe(13);
    expect(await db.todos("SELECT id FROM contacto_directorio WHERE id LIKE 'dir-_' AND eliminado_en IS NOT NULL")).toEqual([{ id: 'dir-1' }]);
    expect((await contactosDirectorio(db, 'PUE')).length).toBe(5);
    expect(await db.todos('SELECT id, contacto_id, comentario, estado_codigo FROM reporte_contacto')).toEqual([{ id: 'rep', contacto_id: 'dir-1', comentario: 'x', estado_codigo: null }]);
    // Lo de la versión 9 (spec 022) queda igual, y las citas no se vuelven a pedir.
    expect(await db.primero("SELECT paciente_id FROM medicamento WHERE id = 'propio'")).toEqual({ paciente_id: 'pac' });
    expect(await db.todos('SELECT especialidad_otra FROM cita')).toEqual([{ especialidad_otra: 'Cardiología' }]);
    expect(await contar(db, 'estado_sincronizacion')).toBe(1);
    // La app se cerró antes de anotar la versión: al abrir otra vez no falla ni duplica.
    const antes = await contar(db, 'contacto_directorio');
    await db.ejecutar('PRAGMA user_version = 9');
    await prepararBase(db);
    expect(await contar(db, 'contacto_directorio')).toBe(antes);
    expect(await contar(db, 'reporte_contacto')).toBe(1);
  });

  it('de la versión 10 a la actual retira lo ficticio de Aprende sin borrarlo y pone el podcast (spec 020)', async () => {
    const db = await crearDbPrueba();
    await prepararBase(db);
    await db.ejecutar(`
      DROP TABLE fuente_descarga;
      DELETE FROM contenido WHERE tipo_contenido_codigo = 'fuente';
      DELETE FROM tipo_contenido WHERE codigo = 'fuente';
      INSERT INTO contenido (id, tipo_contenido_codigo, titulo, estado_publicacion) VALUES ('cont-video-1', 'video', 'X', 'publicado'),
        ('cont-art-1', 'articulo', 'X', 'publicado'), ('cont-art-2', 'articulo', 'X', 'publicado'), ('cont-nov-1', 'novedad', 'X', 'publicado');
      PRAGMA user_version = 10`);
    await prepararBase(db);
    expect(await version(db)).toBe(13);
    expect(await db.todos("SELECT id FROM contenido WHERE id LIKE 'cont-%' AND eliminado_en IS NOT NULL ORDER BY id"))
      .toEqual([{ id: 'cont-art-1' }, { id: 'cont-art-2' }, { id: 'cont-nov-1' }, { id: 'cont-video-1' }]);
    expect((await fuentesAprende(db)).map((f) => f.titulo)).toEqual(['Resignificando el Parkinson MX']);
    expect(await contenidoCalma(db)).toHaveLength(5);
  });

  it('de la 11 a la actual agrega los cuestionarios y lo que va a medias, sin perder datos (spec 002)', async () => {
    const db = await crearDbPrueba();
    await prepararBase(db);
    await db.ejecutar(`
      DROP TABLE cuestionario_en_curso;
      DELETE FROM opcion_respuesta WHERE pregunta_id LIKE 'gds-15%' OR pregunta_id LIKE 'pas%';
      DELETE FROM pregunta WHERE instrumento_id IN ('gds-15-v1', 'pas-v1');
      DELETE FROM instrumento WHERE id IN ('gds-15-v1', 'pas-v1');
      INSERT INTO usuario (id, auth_id, nombre) VALUES ('ana', 'ana', 'Ana');
      INSERT INTO paciente (id, usuario_id, nombre_preferido) VALUES ('pac', 'ana', 'Ana');
      INSERT INTO aplicacion (id, instrumento_id, paciente_id, registrado_por, fuente, completado_en, puntaje)
        VALUES ('apl', 'animo-diario-v1', 'pac', 'ana', 'paciente', '2026-12-30T10:00', 4);
      PRAGMA user_version = 11`);
    await prepararBase(db);
    expect(await version(db)).toBe(13);
    expect(await contar(db, 'cuestionario_en_curso')).toBe(0);
    expect(await db.todos("SELECT instrumento_id, COUNT(*) AS n FROM pregunta WHERE instrumento_id IN ('gds-15-v1', 'pas-v1') GROUP BY 1 ORDER BY 1"))
      .toEqual([{ instrumento_id: 'gds-15-v1', n: 15 }, { instrumento_id: 'pas-v1', n: 12 }]);
    expect(await db.todos('SELECT id, puntaje FROM aplicacion')).toEqual([{ id: 'apl', puntaje: 4 }]);
  });

  it('de la 12 a la 13 agrega las notas para el médico sin perder citas (spec 006)', async () => {
    const db = await crearDbPrueba();
    await prepararBase(db);
    await db.ejecutar(`
      DROP TABLE nota_consulta;
      INSERT INTO usuario (id, auth_id, nombre) VALUES ('ana', 'ana', 'Ana');
      INSERT INTO paciente (id, usuario_id, nombre_preferido) VALUES ('pac', 'ana', 'Ana');
      INSERT INTO cita (id, paciente_id, especialidad_codigo, fecha_hora) VALUES ('cita', 'pac', 'neurologia', '2027-02-01T10:00');
      PRAGMA user_version = 12`);
    await prepararBase(db);
    expect(await version(db)).toBe(13);
    await db.correr("INSERT INTO nota_consulta (id, paciente_id, cita_id, texto, registrado_por) VALUES ('n1', 'pac', 'cita', '¿Puedo cambiar la hora?', 'ana')");
    expect(await contar(db, 'nota_consulta')).toBe(1);
    expect(await contar(db, 'cita')).toBe(1);
  });
});
