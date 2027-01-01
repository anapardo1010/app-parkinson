import { readdirSync, readFileSync } from 'fs';
import { join } from 'path';
import type { Db } from '@/data/db/tipos';
import { sincronizar } from '@/data/nube/sincronizar';
import {
  cuestionarioPendiente, entrarConCuenta, guardarAplicacion, guardarEnCurso, instrumentoActivo, leerEnCurso, posponerCuestionario, prepararBase, resumenCola, ultimaAplicacion,
} from '@/data/repositorio';
import { LINEA_DE_LA_VIDA } from '@/config/ayuda';
import { configDe, InstrumentoConfig, INSTRUMENTOS, opcionesDePregunta } from '@/features/cuestionarios/definicion';
import { GRACIAS, mensajeFinal, puntajePorPartes, SUGERENCIA } from '@/features/cuestionarios/resultado';
import { AccesoDenegado } from '@/features/permisos/permisos';
import { fechaISO, sumarDias } from '@/lib/fechas';
import { crearDbPrueba } from './dbPrueba';
import { ANA, conLuis, cuentaDeAna, cuentaDeLuis, LUIS, PACIENTE } from './personasPrueba';
import { crearServidor } from './servidorEnMemoria';

jest.mock('expo-crypto', () => ({ randomUUID: () => jest.requireActual('crypto').randomUUID() }));

const gds = configDe('gds-15', 1)!;
const pas = configDe('pas', 1)!;
/** Puntos al elegir, en cada pregunta, la opción que está en esa posición. */
const puntos = (inst: InstrumentoConfig, elegidas: number[]) => inst.preguntas.map((p, i) => opcionesDePregunta(inst, p)[elegidas[i]].valor!);
const todas = (inst: InstrumentoConfig, opcion: number) => puntos(inst, inst.preguntas.map(() => opcion));
const SI = 0;
const NO = 1;

describe('puntaje (spec 002)', () => {
  it('GDS-15: las inversas son 1, 5, 7, 11 y 13, como en la hoja de calificación del autor', () => {
    expect(gds.preguntas).toHaveLength(15);
    expect(gds.preguntas.flatMap((p, i) => (p.inversa ? [i + 1] : []))).toEqual([1, 5, 7, 11, 13]);
    expect(puntajePorPartes(gds, todas(gds, SI)).total).toBe(10);
    expect(puntajePorPartes(gds, todas(gds, NO)).total).toBe(5);
    // Sin ningún síntoma y con todos.
    expect(puntajePorPartes(gds, puntos(gds, gds.preguntas.map((p) => (p.inversa ? SI : NO)))).total).toBe(0);
    expect(puntajePorPartes(gds, puntos(gds, gds.preguntas.map((p) => (p.inversa ? NO : SI)))).total).toBe(15);
    // A mano: sí a 2, 4 y 9 (3 puntos); no a 1 y 13 (2 puntos).
    expect(puntajePorPartes(gds, puntos(gds, [NO, SI, NO, SI, SI, NO, SI, NO, SI, NO, SI, NO, NO, NO, NO])).total).toBe(5);
  });

  it('PAS: 5, 4 y 3 preguntas de 0 a 4, por partes y total', () => {
    expect(puntajePorPartes(pas, todas(pas, 4))).toEqual({ total: 48, partes: { A: 20, B: 16, C: 12 } });
    expect(puntajePorPartes(pas, todas(pas, 0))).toEqual({ total: 0, partes: { A: 0, B: 0, C: 0 } });
    expect(puntajePorPartes(pas, puntos(pas, [1, 2, 3, 0, 4, 1, 0, 2, 0, 3, 0, 1]))).toEqual({ total: 17, partes: { A: 10, B: 3, C: 4 } });
  });

  it('desde el corte sugiere comentarlo; por debajo solo agradece', () => {
    expect([5, 6].map((n) => mensajeFinal(gds, n))).toEqual([GRACIAS, `${GRACIAS} ${SUGERENCIA}`]);
    expect([13, 14].map((n) => mensajeFinal(pas, n))).toEqual([GRACIAS, `${GRACIAS} ${SUGERENCIA}`]);
    expect([gds, pas].every((i) => i.corte?.provisional && i.corte.cita && i.cita && i.licencia)).toBe(true);
  });

  it('nada de lo que se lee dice "depresión" ni "ansiedad"', () => {
    const visible = [gds, pas].flatMap((i) => [i.nombre, i.fuente, ...i.partes!.flatMap((p) => [p.instruccion, ...p.opciones.map((o) => o.etiqueta)]), ...i.preguntas.map((p) => p.texto)]);
    expect([...visible, GRACIAS, SUGERENCIA, LINEA_DE_LA_VIDA.texto].join(' ')).not.toMatch(/depresi|ansiedad|anxiety|depression/i);
  });
});

describe('cuestionarios en la base (spec 002)', () => {
  let db: Db;
  const hoy = new Date();
  const dia = (n: number) => fechaISO(sumarDias(hoy, n));
  const toca = (cuando: string, quien = ANA) => cuestionarioPendiente(db, quien, PACIENTE, cuando);
  const contestar = async (codigo: string, opcion: number, quien = ANA) => {
    const inst = (await instrumentoActivo(db, codigo))!;
    return guardarAplicacion(db, quien, PACIENTE, inst.id, inst.preguntas.map((p) => ({ preguntaId: p.id, opcionId: p.opciones[opcion].id, valor: p.opciones[opcion].valor })));
  };
  const contestadoEl = (codigo: string, fecha: string) =>
    db.correr('UPDATE aplicacion SET completado_en = ? WHERE instrumento_id = ?', [`${fecha}T23:50`, `${codigo}-v1`]);

  beforeEach(async () => {
    db = await crearDbPrueba();
    await prepararBase(db);
    await entrarConCuenta(db, cuentaDeAna());
  });

  it('la migración de Supabase tiene los mismos cuestionarios, preguntas y puntos que la app', async () => {
    const nube = await crearDbPrueba();
    await prepararBase(nube);
    await nube.ejecutar('DELETE FROM opcion_respuesta; DELETE FROM pregunta; DELETE FROM instrumento');
    const carpeta = join(__dirname, '../supabase/migrations');
    for (const archivo of readdirSync(carpeta).sort()) {
      const sql = readFileSync(join(carpeta, archivo), 'utf8');
      for (const [s] of sql.matchAll(/^(insert into|update) public\.(instrumento|pregunta|opcion_respuesta)\b[^;]*;/gm)) await nube.ejecutar(s.replace('public.', ''));
    }
    const leer = async (d: Db) => [
      await d.todos('SELECT id, codigo, nombre, version, tipo_instrumento_codigo, frecuencia, quien_responde, licencia, provisional, activo FROM instrumento ORDER BY id'),
      await d.todos('SELECT id, instrumento_id, orden, texto, tipo_respuesta_codigo, minimo, maximo, etiqueta_minimo, etiqueta_maximo, obligatoria FROM pregunta ORDER BY id'),
      await d.todos('SELECT id, pregunta_id, orden, etiqueta, valor FROM opcion_respuesta ORDER BY id'),
    ];
    expect(await leer(nube)).toEqual(await leer(db));
    expect(INSTRUMENTOS).toHaveLength(5);
  });

  it('guarda el puntaje con las inversas ya volteadas', async () => {
    await contestar('gds-15', SI);
    expect(await ultimaAplicacion(db, ANA, PACIENTE, 'gds-15')).toMatchObject({ puntaje: 10, fuente: 'paciente' });
  });

  it('la primera vez sale al tercer día de uso, y como máximo uno por día', async () => {
    expect(await toca(dia(0))).toBeNull();
    expect(await toca(dia(1))).toBeNull();
    expect(await toca(dia(2))).toEqual({ codigo: 'gds-15', aMedias: false });
    await contestar('gds-15', NO);
    await contestadoEl('gds-15', dia(2));
    expect(await toca(dia(2))).toBeNull();
    expect(await toca(dia(3))).toEqual({ codigo: 'pas', aMedias: false });
  });

  it('después sale a los 30 y a los 14 días, no antes', async () => {
    await contestar('gds-15', NO);
    await contestar('pas', 0);
    await contestadoEl('gds-15', '2027-01-03');
    await contestadoEl('pas', '2027-01-20');
    expect(await toca('2027-02-01')).toBeNull(); // 29 y 12 días
    expect(await toca('2027-02-02')).toEqual({ codigo: 'gds-15', aMedias: false });
    await contestadoEl('gds-15', '2027-02-02');
    await contestadoEl('pas', '2027-01-21');
    expect(await toca('2027-02-03')).toBeNull(); // PAS: 13 días
    expect(await toca('2027-02-04')).toEqual({ codigo: 'pas', aMedias: false });
  });

  it('posponer lo mueve un día y se puede deshacer', async () => {
    await posponerCuestionario(db, ANA, PACIENTE, 'gds-15', dia(3));
    expect(await toca(dia(2))).toBeNull();
    expect(await toca(dia(3))).toEqual({ codigo: 'gds-15', aMedias: false });
    await posponerCuestionario(db, ANA, PACIENTE, 'gds-15', null);
    expect(await toca(dia(2))).toEqual({ codigo: 'gds-15', aMedias: false });
  });

  it('un acompañante no lo contesta por la persona ni lo ve como pendiente', async () => {
    await conLuis(db);
    await expect(contestar('gds-15', SI, LUIS)).rejects.toThrow(AccesoDenegado);
    expect(await db.todos("SELECT id FROM aplicacion WHERE instrumento_id = 'gds-15-v1'")).toEqual([]);
    expect(await toca(dia(5), LUIS)).toBeNull();
    // Lo que sí puede registrar sigue igual.
    const animo = (await instrumentoActivo(db, 'animo-diario'))!;
    await guardarAplicacion(db, LUIS, PACIENTE, animo.id, [{ preguntaId: animo.preguntas[0].id, valor: 3 }]);
  });

  it('en el celular del acompañante tampoco', async () => {
    await entrarConCuenta(db, cuentaDeLuis());
    expect(await toca(dia(5), LUIS)).toBeNull();
    await expect(contestar('pas', 1, LUIS)).rejects.toThrow(AccesoDenegado);
  });

  it('salir a la mitad conserva las respuestas, no sube nada y al terminar se vacía', async () => {
    const r = [{ preguntaId: 'gds-15-v1-p1', opcionId: 'gds-15-v1-p1-o2', valor: 1 }];
    await guardarEnCurso(db, ANA, PACIENTE, 'gds-15-v1', { indice: 1, respuestas: r });
    await posponerCuestionario(db, ANA, PACIENTE, 'gds-15', null);
    expect(await leerEnCurso(db, ANA, PACIENTE, 'gds-15-v1')).toEqual({ indice: 1, respuestas: r });
    expect(await toca(dia(2))).toEqual({ codigo: 'gds-15', aMedias: true });
    expect(await resumenCola(db)).toMatchObject({ pendientes: 0 });
    await contestar('gds-15', NO);
    expect(await leerEnCurso(db, ANA, PACIENTE, 'gds-15-v1')).toBeNull();
  });

  it('lo que quedó a medias vale 7 días, y nadie más lo lee', async () => {
    await guardarEnCurso(db, ANA, PACIENTE, 'pas-v1', { indice: 2, respuestas: [] });
    expect(await leerEnCurso(db, ANA, PACIENTE, 'pas-v1', dia(6))).not.toBeNull();
    expect(await leerEnCurso(db, ANA, PACIENTE, 'pas-v1', dia(7))).toBeNull();
    // Avanzar otro día no alarga el plazo; empezar después de vencido, sí.
    const empezo = (n: number) => db.correr('UPDATE cuestionario_en_curso SET empezado_en = ?', [`${dia(n)}T10:00`]);
    await empezo(-5);
    await guardarEnCurso(db, ANA, PACIENTE, 'pas-v1', { indice: 3, respuestas: [] });
    expect(await leerEnCurso(db, ANA, PACIENTE, 'pas-v1', dia(2))).toBeNull();
    await empezo(-9);
    await guardarEnCurso(db, ANA, PACIENTE, 'pas-v1', { indice: 0, respuestas: [] });
    expect(await leerEnCurso(db, ANA, PACIENTE, 'pas-v1', dia(2))).not.toBeNull();
    await expect(leerEnCurso(db, 'otra-persona', PACIENTE, 'pas-v1')).rejects.toThrow(AccesoDenegado);
    await conLuis(db);
    expect(await leerEnCurso(db, LUIS, PACIENTE, 'pas-v1')).toBeNull();
  });

  it('se contesta sin internet, sube al reconectar y en otro celular ya no toca', async () => {
    const s = crearServidor();
    s.sinRed = true;
    await contestar('gds-15', SI);
    await contestar('pas', 2);
    await sincronizar(db, s.conectar(ANA), ANA);
    expect((await resumenCola(db)).pendientes).toBe(2);
    s.sinRed = false;
    expect((await sincronizar(db, s.conectar(ANA), ANA)).estado).toBe('ok');
    expect(s.tablas.aplicacion.map((a) => a.puntaje)).toEqual([10, 24]);
    expect(s.tablas.respuesta).toHaveLength(27);

    db = await crearDbPrueba();
    await prepararBase(db);
    await entrarConCuenta(db, cuentaDeAna());
    expect((await sincronizar(db, s.conectar(ANA), ANA)).estado).toBe('ok');
    expect(await toca(dia(5))).toBeNull();
  });
});
