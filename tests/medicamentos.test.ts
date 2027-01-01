import { readFileSync } from 'fs';
import {
  agregarCita, agregarPrescripcion, catalogoMedicamentos, citasProximas, dosisEnRango, obtenerDosis, opcionesDe, registrarToma, resumenOff, tratamientoActual,
} from '@/data/repositorio';
import { MEDICAMENTOS } from '@/data/semilla/medicamentos';
import type { Db } from '@/data/db/tipos';
import { calcularAdherencia } from '@/features/adherencia/calculo';
import { fechaISO, sumarDias } from '@/lib/fechas';
import { crearDbDemo } from './dbDemo';

jest.mock('expo-crypto', () => {
  const c = jest.requireActual('crypto');
  return { randomUUID: () => c.randomUUID(), CryptoDigestAlgorithm: {}, digestStringAsync: async (_: string, t: string) => c.createHash('sha256').update(t).digest('hex') };
});

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;
const hoy = fechaISO(new Date());
const pasado = fechaISO(sumarDias(new Date(), 2));
const receta = (nombre: string, presentacion: string | null, horas = ['23:59']) => ({ otro: { nombre, presentacion }, cantidad: 1, unidad: 'tableta', horas });

describe('medicamentos propios (spec 022)', () => {
  let db: Db;
  const propios = () => db.todos<{ id: string; paciente_id: string; nombre_generico: string; presentacion: string | null; es_parkinson: number }>(
    'SELECT id, paciente_id, nombre_generico, presentacion, es_parkinson FROM medicamento WHERE paciente_id IS NOT NULL');
  beforeEach(async () => {
    db = await crearDbDemo();
  });

  it('"Aspirina 100 mg" a las 8:00 entra al tratamiento con su hora y cuenta en la adherencia', async () => {
    await agregarPrescripcion(db, 'usr-rosa', 'pac-rosa', receta('Aspirina', '100 mg', ['08:00']));
    const [t] = await tratamientoActual(db, 'usr-rosa', 'pac-rosa');
    expect(t).toMatchObject({ medicamento: 'Aspirina', presentacion: '100 mg', horas: ['08:00'], esParkinson: 0 });
    const [dosis] = await dosisEnRango(db, 'usr-rosa', 'pac-rosa', hoy, pasado);
    expect(dosis).toMatchObject({ medicamento: 'Aspirina', esParkinson: 0 });
    await registrarToma(db, 'usr-rosa', dosis.id, 'no_tomada', 'olvido');
    const { porcentaje } = calcularAdherencia(await dosisEnRango(db, 'usr-rosa', 'pac-rosa', hoy, pasado), `${pasado}T00:00`);
    expect(porcentaje).toBe(0);
    expect((await obtenerDosis(db, 'usr-rosa', dosis.id))!.medicamento).toBe('Aspirina');
  });

  it('se guarda ligado al paciente, con UUID, y se anota para subir antes que su prescripción', async () => {
    await agregarPrescripcion(db, 'usr-rosa', 'pac-rosa', receta('  Aspirina   Protect ', ' '));
    const [m] = await propios();
    expect(m).toMatchObject({ paciente_id: 'pac-rosa', nombre_generico: 'Aspirina Protect', presentacion: null, es_parkinson: 0 });
    expect(m.id).toMatch(UUID);
    const cola = await db.todos<{ tabla: string }>('SELECT tabla FROM cola_envio ORDER BY id LIMIT 3');
    expect(cola.map((c) => c.tabla)).toEqual(['medicamento', 'prescripcion', 'horario_toma']);
  });

  it('si ya lo había escrito se reutiliza; otra presentación es otro', async () => {
    for (const [n, p] of [['Aspirina', '100 mg'], ['ASPIRINA', '100mg'], ['aspirina', '500 mg']] as const) await agregarPrescripcion(db, 'usr-rosa', 'pac-rosa', receta(n, p));
    expect((await propios()).map((m) => m.presentacion).sort()).toEqual(['100 mg', '500 mg']);
  });

  it('si lo escrito ya está en el catálogo, por su genérico o su marca, usa el del catálogo', async () => {
    await agregarPrescripcion(db, 'usr-rosa', 'pac-rosa', receta('pramipexol', '0.5mg'));
    await agregarPrescripcion(db, 'usr-rosa', 'pac-rosa', receta('SINEMET', '250/25 mg'));
    expect(await propios()).toEqual([]);
    expect((await tratamientoActual(db, 'usr-rosa', 'pac-rosa')).map((t) => [t.medicamentoId, t.esParkinson]))
      .toEqual(expect.arrayContaining([['med-pramipexol-0-5', 1], ['med-levodopa-carbidopa-250-25', 1]]));
  });

  it('lo escrito cuenta para el Parkinson solo si la persona lo dice', async () => {
    const otro = { nombre: 'Levodopa genérica', presentacion: null, esParkinson: true };
    await agregarPrescripcion(db, 'usr-rosa', 'pac-rosa', { otro, cantidad: 1, unidad: 'tableta', horas: ['23:59'] });
    expect((await propios()).map((m) => m.es_parkinson)).toEqual([1]);
    expect(JSON.parse((await db.primero<{ carga: string }>("SELECT carga FROM cola_envio WHERE tabla = 'medicamento'"))!.carga).es_parkinson).toBe(true);
  });

  it('un nombre vacío no se guarda y uno largo queda completo', async () => {
    await expect(agregarPrescripcion(db, 'usr-rosa', 'pac-rosa', receta('   ', null))).rejects.toThrow('Escriba el nombre');
    const largo = 'Ácido acetilsalicílico '.repeat(10).trim();
    await agregarPrescripcion(db, 'usr-rosa', 'pac-rosa', receta(largo, null));
    expect((await propios()).map((m) => m.nombre_generico)).toEqual([largo]);
  });

  it('lo de una persona no aparece en la búsqueda de otra, ni se puede usar en su tratamiento', async () => {
    await agregarPrescripcion(db, 'usr-maria', 'pac-maria', receta('Aspirina', null));
    const [{ id }] = await propios();
    const nombres = async (u: string, p: string) => (await catalogoMedicamentos(db, u, p)).filter((m) => m.propio).map((m) => m.nombre);
    expect(await nombres('usr-maria', 'pac-maria')).toEqual(['Aspirina']);
    expect(await nombres('usr-laura', 'pac-maria')).toEqual(['Aspirina']);
    expect(await nombres('usr-rosa', 'pac-rosa')).toEqual([]);
    await expect(catalogoMedicamentos(db, 'usr-rosa', 'pac-maria')).rejects.toThrow('No tiene permiso');
    await expect(agregarPrescripcion(db, 'usr-rosa', 'pac-rosa', { medicamentoId: id, cantidad: 1, unidad: 'tableta', horas: ['08:00'] })).rejects.toThrow('medicamento');
  });

  it('un acompañante que registra puede agregarlo; uno de solo ver, no', async () => {
    await agregarPrescripcion(db, 'usr-juan', 'pac-maria', receta('Aspirina', null));
    await expect(agregarPrescripcion(db, 'usr-laura', 'pac-maria', receta('Omeprazol', null))).rejects.toThrow('No tiene permiso');
    expect((await propios()).map((m) => m.nombre_generico)).toEqual(['Aspirina']);
  });

  it('el patrón de off no toma en cuenta los que no son para el Parkinson', async () => {
    const desde = fechaISO(sumarDias(new Date(), -30));
    const antes = await resumenOff(db, 'usr-maria', 'pac-maria', desde, pasado);
    expect(antes.patron).not.toBeNull();
    await agregarPrescripcion(db, 'usr-maria', 'pac-maria', receta('Aspirina', null));
    const { id: horario } = (await db.primero<{ id: string }>("SELECT h.id FROM horario_toma h JOIN prescripcion p ON p.id = h.prescripcion_id JOIN medicamento m ON m.id = p.medicamento_id WHERE m.paciente_id IS NOT NULL"))!;
    // Una aspirina tomada un minuto antes de cada off.
    for (const [i, o] of antes.offs.entries()) {
      const hora = `${o.ocurridoEn.slice(0, 11)}00:0${i % 10}`;
      await db.correr("INSERT INTO dosis_programada (id, paciente_id, horario_toma_id, fecha_hora_programada) VALUES (?, 'pac-maria', ?, ?)", [`d${i}`, horario, `${hora}:${10 + i}`]);
      await db.correr(
        "INSERT INTO registro_toma (id, paciente_id, dosis_programada_id, estado_toma_codigo, hora_real, registrado_por, fuente) VALUES (?, 'pac-maria', ?, 'tomada', ?, 'usr-maria', 'paciente')",
        [`r${i}`, `d${i}`, o.ocurridoEn]);
    }
    const despues = await resumenOff(db, 'usr-maria', 'pac-maria', desde, pasado);
    expect(despues.patron).toEqual(antes.patron);
    expect(despues.ultimaToma).toBe(antes.ultimaToma);
  });
});

describe('catálogo de medicamentos (spec 022)', () => {
  it('la semilla y la migración de la nube tienen los mismos datos', () => {
    const sql = readFileSync(`${__dirname}/../supabase/migrations/0005_medicamentos_propios.sql`, 'utf8');
    const filas = Array.from(sql.matchAll(/^ {2}\('(med-[^']+)', '([^']+)', (?:null|'([^']+)'), '([^']+)', true\)/gm), (m) => [m[1], m[2], m[3] ?? null, m[4]]);
    expect(filas).toEqual(MEDICAMENTOS);
    expect(new Set(MEDICAMENTOS.map(([id]) => id)).size).toBe(MEDICAMENTOS.length);
  });

  it('la app lo ofrece completo, marcado para el Parkinson, y hay unidad para los parches', async () => {
    const db = await crearDbDemo();
    const lista = await catalogoMedicamentos(db, 'usr-rosa', 'pac-rosa');
    expect(lista).toHaveLength(MEDICAMENTOS.length);
    expect(lista.find((m) => m.id === 'med-rasagilina')).toEqual({ id: 'med-rasagilina', nombre: 'Rasagilina', comercial: 'Azilect', presentacion: '1 mg', propio: false });
    expect(await db.primero('SELECT COUNT(*) AS n FROM medicamento WHERE es_parkinson = 0')).toEqual({ n: 0 });
    expect((await opcionesDe(db, 'unidad_dosis')).map((u) => u.codigo)).toContain('parche');
  });
});

describe('citas con otra especialidad (spec 022)', () => {
  const fechaHora = `${fechaISO(sumarDias(new Date(), 3))}T10:00`;
  it('se guarda y se muestra, con nombres largos completos', async () => {
    const db = await crearDbDemo();
    const medico = 'Dra. María Guadalupe de los Ángeles Hernández Villavicencio '.repeat(3).trim();
    await agregarCita(db, 'usr-rosa', 'pac-rosa', { especialidad: null, especialidadOtra: ' Cardiología ', fechaHora, medico, lugar: null });
    expect(await citasProximas(db, 'usr-rosa', 'pac-rosa')).toMatchObject([{ especialidad: 'Cardiología', especialidadCodigo: null, medico }]);
  });

  it('exige una especialidad y solo una', async () => {
    const db = await crearDbDemo();
    const cita = { fechaHora, medico: null, lugar: null };
    await expect(agregarCita(db, 'usr-rosa', 'pac-rosa', { ...cita, especialidad: null, especialidadOtra: '  ' })).rejects.toThrow('especialidad');
    await expect(agregarCita(db, 'usr-rosa', 'pac-rosa', { ...cita, especialidad: 'neurologia', especialidadOtra: 'X' })).rejects.toThrow('especialidad');
  });
});
