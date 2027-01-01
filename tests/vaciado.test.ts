import { agregarPrescripcion, contextoDeUsuario, entrarConCuenta, vaciarDatos, vaciarPaciente } from '@/data/repositorio';
import { TABLAS } from '@/data/esquema';
import type { Db } from '@/data/db/tipos';
import { crearDbDemo } from './dbDemo';
import { ANA, cuentaDeAna } from './personasPrueba';

jest.mock('expo-crypto', () => {
  const c = jest.requireActual('crypto');
  return { randomUUID: () => c.randomUUID(), CryptoDigestAlgorithm: {}, digestStringAsync: async (_: string, t: string) => c.createHash('sha256').update(t).digest('hex') };
});

const DEL_EQUIPO = ['documento_legal', 'medicamento', 'instrumento', 'pregunta', 'opcion_respuesta', 'contenido', 'contacto_directorio'];
const n = async (db: Db, tabla: string, filtro = '1 = 1') => (await db.primero<{ n: number }>(`SELECT COUNT(*) AS n FROM ${tabla} WHERE ${filtro}`))!.n;

describe('vaciar el celular (spec 005c)', () => {
  let db: Db;
  beforeEach(async () => {
    db = await crearDbDemo();
  });

  it('al salir no queda ningún dato de personas y sigue lo que publica el equipo', async () => {
    expect(await n(db, 'registro_toma')).toBeGreaterThan(0);
    await db.correr("INSERT INTO cuestionario_en_curso (usuario_id, paciente_id, instrumento_id, respuestas, actualizado_en) VALUES ('usr-maria', 'pac-maria', 'gds-15-v1', '[]', 'x')");
    await vaciarDatos(db);
    for (const t of [...TABLAS.filter((x) => !DEL_EQUIPO.includes(x)), 'cola_envio', 'estado_sincronizacion', 'cuestionario_en_curso']) expect([t, await n(db, t)]).toEqual([t, 0]);
    for (const t of ['medicamento', 'instrumento', 'contacto_directorio']) expect(await n(db, t)).toBeGreaterThan(0);
  });

  it('vaciar a una persona no toca a las demás ni a la cuenta de este celular', async () => {
    const otros = await n(db, 'paciente', "id <> 'pac-maria'");
    expect(otros).toBeGreaterThan(0);
    await vaciarPaciente(db, 'pac-maria');
    expect(await n(db, 'paciente', "id <> 'pac-maria'")).toBe(otros);
    for (const t of ['registro_toma', 'dosis_programada', 'vinculo_acompanante', 'bitacora_acceso', 'respuesta']) expect([t, await n(db, t, "paciente_id = 'pac-maria'")]).toEqual([t, 0]);
    expect(await n(db, 'usuario', "id = 'usr-juan'")).toBe(1); // tiene auth_id: es una cuenta de este celular
  });

  it('entrar con otra cuenta vacía lo de la anterior; volver a entrar con la misma lo conserva', async () => {
    await entrarConCuenta(db, cuentaDeAna());
    expect(await n(db, 'registro_toma')).toBe(0);
    expect(await n(db, 'usuario')).toBe(1);
    await db.correr("INSERT INTO cola_envio (usuario_id, tabla, registro_id, operacion, carga, creado_en) VALUES (?, 'cita', 'c', 'insertar', '{}', 'x')", [ANA]);
    await entrarConCuenta(db, cuentaDeAna());
    expect(await n(db, 'cola_envio')).toBe(1);
    expect((await contextoDeUsuario(db, ANA)).pacientes).toHaveLength(1);
  });

  it('quita los medicamentos que escribió la persona y deja el catálogo (spec 022)', async () => {
    const aspirina = { otro: { nombre: 'Aspirina', presentacion: null }, cantidad: 1, unidad: 'tableta', horas: ['08:00'] };
    const catalogo = await n(db, 'medicamento');
    await agregarPrescripcion(db, 'usr-maria', 'pac-maria', aspirina);
    await agregarPrescripcion(db, 'usr-rosa', 'pac-rosa', aspirina);
    await vaciarPaciente(db, 'pac-maria');
    expect(await db.todos('SELECT paciente_id FROM medicamento WHERE paciente_id IS NOT NULL')).toEqual([{ paciente_id: 'pac-rosa' }]);
    await vaciarDatos(db);
    expect(await n(db, 'medicamento')).toBe(catalogo);
    expect(await n(db, 'medicamento', 'paciente_id IS NOT NULL')).toBe(0);
  });
});
