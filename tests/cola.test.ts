import {
  agregarCita, agregarPrescripcion, asegurarDosis, cambiarAvisoOff, deshacerEstado, deshacerRegistro, dosisEnRango, guardarAplicacion,
  guardarCuentaLocal, instrumentoActivo, marcarAvisoVisto, prepararBase, prepararDosis, registrarConsentimiento, registrarEstado, registrarToma, resumenCola,
  retirarAcompanante,
} from '@/data/repositorio';
import { idDosis } from '@/lib/id';
import { fechaISO, sumarDias } from '@/lib/fechas';
import type { Db } from '@/data/db/tipos';
import { crearDbPrueba } from './dbPrueba';
import { ANA, conLuis, cuentaDeAna, cuentaDeLuis, LUIS, PACIENTE, VINCULO } from './personasPrueba';

jest.mock('expo-crypto', () => ({ randomUUID: () => jest.requireActual('crypto').randomUUID() }));

type Renglon = { tabla: string; operacion: string; registro_id: string; carga: string; usuario_id: string; paciente_id: string | null };
const cola = (db: Db) => db.todos<Renglon>('SELECT * FROM cola_envio ORDER BY id');
const limpiar = (db: Db) => db.correr('DELETE FROM cola_envio');
const rango = [fechaISO(new Date()), fechaISO(sumarDias(new Date(), 3))] as const;

async function celular(cuenta = cuentaDeAna()) {
  const db = await crearDbPrueba();
  await prepararBase(db);
  await guardarCuentaLocal(db, cuenta);
  return db;
}
const conTratamiento = async (db: Db, usuario = ANA) => {
  await agregarPrescripcion(db, usuario, PACIENTE, { medicamentoId: 'med-levodopa', cantidad: 1, unidad: 'tableta', horas: ['08:00'] });
  await asegurarDosis(db, PACIENTE, new Date(), 3, usuario);
  return (await dosisEnRango(db, usuario, PACIENTE, ...rango))[0];
};

describe('cola de envío (spec 005c)', () => {
  it('agregar un medicamento anota prescripción, horario y dosis, en ese orden', async () => {
    const db = await celular();
    await conTratamiento(db);
    const tablas = (await cola(db)).map((r) => r.tabla);
    expect(Array.from(new Set(tablas))).toEqual(['prescripcion', 'horario_toma', 'dosis_programada']);
    expect((await cola(db)).every((r) => r.usuario_id === ANA && r.paciente_id === PACIENTE && r.operacion === 'insertar')).toBe(true);
  });

  it('las dosis llevan UUID v5 de su horario y momento', async () => {
    const db = await celular();
    await conTratamiento(db);
    const dosis = await db.todos<{ id: string; horario_toma_id: string; fecha_hora_programada: string }>('SELECT * FROM dosis_programada');
    expect(dosis.length).toBeGreaterThan(0);
    for (const d of dosis) expect(d.id).toBe(idDosis(d.horario_toma_id, d.fecha_hora_programada));
  });

  it('generar las dosis otra vez no las anota de nuevo', async () => {
    const db = await celular();
    await conTratamiento(db);
    await limpiar(db);
    await prepararDosis(db, ANA);
    expect(await cola(db)).toHaveLength(0);
  });

  it('registrar una toma la anota con creado_en en hora con zona, y deshacer anota eliminado_en', async () => {
    const db = await celular();
    const dosis = await conTratamiento(db);
    const id = await registrarToma(db, ANA, dosis.id, 'tomada');
    await deshacerRegistro(db, ANA, dosis.id);
    const renglones = (await cola(db)).filter((r) => r.tabla === 'registro_toma');
    expect(renglones.map((r) => [r.operacion, r.registro_id])).toEqual([['insertar', id], ['actualizar', id]]);
    const alta = JSON.parse(renglones[0].carga);
    expect(alta).toMatchObject({ id, paciente_id: PACIENTE, dosis_programada_id: dosis.id, estado_toma_codigo: 'tomada' });
    expect(alta.creado_en).toMatch(/Z$/);
    expect(Object.keys(JSON.parse(renglones[1].carga))).toEqual(['eliminado_en']);
    expect(JSON.parse(renglones[1].carga).eliminado_en).toMatch(/Z$/);
    const local = await db.primero<{ creado_en: string; eliminado_en: string }>('SELECT creado_en, eliminado_en FROM registro_toma');
    expect(local!.creado_en).toMatch(/^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d$/);
    expect(local!.eliminado_en).toMatch(/^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d$/);
  });

  it('si la escritura falla, no queda renglón en la cola ni en la bitácora', async () => {
    const db = await celular();
    const dosis = await conTratamiento(db);
    await limpiar(db);
    await expect(registrarToma(db, ANA, dosis.id, 'inexistente' as never)).rejects.toThrow();
    expect(await cola(db)).toHaveLength(0);
    expect(await db.todos('SELECT * FROM registro_toma')).toHaveLength(0);
  });

  it('off, avisos, visto, cuestionario, cita, consentimiento y acompañantes también se anotan', async () => {
    const db = await celular();
    await conLuis(db);
    await cambiarAvisoOff(db, ANA, PACIENTE, VINCULO, true);
    const { id } = await registrarEstado(db, ANA, PACIENTE, 'off');
    const aviso = (await db.primero<{ id: string }>('SELECT id FROM aviso_acompanante'))!.id;
    await marcarAvisoVisto(db, LUIS, aviso);
    await deshacerEstado(db, ANA, id);
    const animo = (await instrumentoActivo(db, 'animo-diario'))!;
    await guardarAplicacion(db, ANA, PACIENTE, animo.id, [{ preguntaId: animo.preguntas[0].id, valor: 4 }]);
    await agregarCita(db, ANA, PACIENTE, { especialidad: 'neurologia', fechaHora: '2030-01-04T10:00', medico: null, lugar: null });
    await registrarConsentimiento(db, ANA, null, 'aviso_privacidad', true);
    await retirarAcompanante(db, ANA, PACIENTE, VINCULO);
    expect((await cola(db)).map((r) => `${r.operacion} ${r.tabla}`)).toEqual([
      'actualizar vinculo_acompanante', 'insertar registro_estado', 'insertar aviso_acompanante', 'actualizar aviso_acompanante',
      'actualizar registro_estado', 'actualizar aviso_acompanante', 'insertar aplicacion', 'insertar respuesta', 'insertar cita',
      'insertar consentimiento', 'actualizar vinculo_acompanante',
    ]);
    const cargas = (await cola(db)).map((r) => JSON.parse(r.carga));
    expect(cargas[0]).toEqual({ avisar_off: true });
    expect(cargas[9].otorgado).toBe(true);
    expect(cargas[10].estado_vinculo).toBe('retirado');
  });

  it('el acompañante de solo lectura genera las dosis para verlas, pero no las anota', async () => {
    const db = await celular(cuentaDeLuis('solo_ver'));
    await db.correr(`INSERT INTO prescripcion (id, paciente_id, medicamento_id, dosis_cantidad, unidad_codigo, fecha_inicio) VALUES ('p1', ?, 'med-levodopa', 1, 'tableta', '2026-01-01')`, [PACIENTE]);
    await db.correr(`INSERT INTO horario_toma (id, paciente_id, prescripcion_id, hora) VALUES ('h1', ?, 'p1', '08:00')`, [PACIENTE]);
    await prepararDosis(db, LUIS);
    expect(await db.todos('SELECT id FROM dosis_programada')).toHaveLength(2);
    expect(await cola(db)).toHaveLength(0);
    // Si después le dan permiso de registrar, la dosis viaja antes que su registro.
    await guardarCuentaLocal(db, cuentaDeLuis('ver_registrar'));
    const [dosis] = await dosisEnRango(db, LUIS, PACIENTE, ...rango);
    await registrarToma(db, LUIS, dosis.id, 'tomada');
    expect((await cola(db)).map((r) => r.tabla)).toEqual(['dosis_programada', 'registro_toma']);
  });

  it('el resumen cuenta lo que la persona registró, no las dosis generadas', async () => {
    const db = await celular();
    const dosis = await conTratamiento(db);
    await registrarToma(db, ANA, dosis.id, 'tomada');
    await deshacerRegistro(db, ANA, dosis.id);
    expect(await resumenCola(db)).toMatchObject({ pendientes: 2, fallidos: 0, ultima: null });
    await db.correr("UPDATE cola_envio SET fallido_en = 'x' WHERE tabla = 'registro_toma'");
    expect(await resumenCola(db)).toMatchObject({ pendientes: 1, fallidos: 1 });
  });
});
