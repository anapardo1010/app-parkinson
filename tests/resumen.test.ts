import {
  datosDelResumen,
  deshacerRegistro,
  dosisEnRango,
  guardarNotaConsulta,
  notaConsulta,
  ultimaCitaPasada,
} from '@/data/repositorio';
import { DEMO } from '@/data/semilla';
import { AccesoDenegado } from '@/features/permisos/permisos';
import { fechaISO, sumarDias } from '@/lib/fechas';
import type { Db } from '@/data/db/tipos';
import { crearDbDemo } from './dbDemo';

jest.mock('expo-crypto', () => {
  const nodeCrypto = jest.requireActual('crypto');
  return {
    randomUUID: () => nodeCrypto.randomUUID(),
    CryptoDigestAlgorithm: { SHA256: 'SHA-256' },
    digestStringAsync: async (_alg: string, texto: string) => nodeCrypto.createHash('sha256').update(texto).digest('hex'),
  };
});

const dia = (d: number) => fechaISO(sumarDias(new Date(), d));
const cita = (db: Db, id: string, fechaHora: string, eliminada = false) =>
  db.correr(
    `INSERT INTO cita (id, paciente_id, especialidad_codigo, fecha_hora, registrado_por, eliminado_en) VALUES (?, ?, 'neurologia', ?, ?, ?)`,
    [id, DEMO.paciente, fechaHora, DEMO.maria, eliminada ? dia(0) : null],
  );

describe('resumen: datos', () => {
  let db: Db;
  beforeEach(async () => {
    db = await crearDbDemo();
  });

  it('la última cita es la más reciente de un día anterior a hoy, sin contar las eliminadas', async () => {
    expect(await ultimaCitaPasada(db, DEMO.maria, DEMO.paciente)).toBeNull();
    await cita(db, 'c-10', `${dia(-10)}T10:00`);
    await cita(db, 'c-3', `${dia(-3)}T10:00`, true);
    await cita(db, 'c-hoy', `${dia(0)}T00:01`);
    expect(await ultimaCitaPasada(db, DEMO.maria, DEMO.paciente)).toBe(`${dia(-10)}T10:00`);
  });

  it('el periodo cambia los datos: 7 días traen menos dosis que 30', async () => {
    const semana = await datosDelResumen(db, DEMO.maria, DEMO.paciente, 'semana');
    const mes = await datosDelResumen(db, DEMO.maria, DEMO.paciente, 'mes');
    expect(semana.periodo).toMatchObject({ opcion: 'semana', desde: dia(-6), hasta: dia(1) });
    expect(semana.dosis.every((d) => d.programada >= dia(-6))).toBe(true);
    expect(mes.dosis.length).toBeGreaterThan(semana.dosis.length);
    expect(mes.offs.length).toBeGreaterThan(semana.offs.length);
    expect(mes.animo.length).toBeGreaterThan(semana.animo.length);
    expect(mes.tratamiento.length).toBeGreaterThan(0);
    expect(mes.paciente).toBe('María');
  });

  it('sin cita anterior empieza en 30 días; con una, desde ella', async () => {
    expect((await datosDelResumen(db, DEMO.maria, DEMO.paciente, null)).periodo.opcion).toBe('mes');
    await cita(db, 'c-10', `${dia(-10)}T10:00`);
    const d = await datosDelResumen(db, DEMO.maria, DEMO.paciente, null);
    expect(d.periodo).toMatchObject({ opcion: 'cita', desde: dia(-10) });
    expect(d.proximaCita?.id).toBe('cita-neuro');
  });

  it('solo trae los cuestionarios GDS-15 y PAS del periodo', async () => {
    await db.correr(
      `INSERT INTO aplicacion (id, instrumento_id, paciente_id, registrado_por, fuente, completado_en, puntaje) VALUES
        ('g1', 'gds-15-v1', ?, ?, 'paciente', ?, 6), ('p1', 'pas-v1', ?, ?, 'paciente', ?, 20), ('g0', 'gds-15-v1', ?, ?, 'paciente', ?, 3)`,
      [DEMO.paciente, DEMO.maria, `${dia(-2)}T10:00`, DEMO.paciente, DEMO.maria, `${dia(-1)}T10:00`, DEMO.paciente, DEMO.maria, `${dia(-40)}T10:00`],
    );
    const d = await datosDelResumen(db, DEMO.maria, DEMO.paciente, 'mes');
    expect(d.escalas).toEqual([
      { codigo: 'gds-15', puntaje: 6, completadoEn: `${dia(-2)}T10:00` },
      { codigo: 'pas', puntaje: 20, completadoEn: `${dia(-1)}T10:00` },
    ]);
  });

  it('una toma deshecha no cuenta', async () => {
    const tomada = (await dosisEnRango(db, DEMO.maria, DEMO.paciente, dia(-3), dia(-2))).find((x) => x.estado === 'tomada')!;
    await deshacerRegistro(db, DEMO.maria, tomada.id);
    const datos = await datosDelResumen(db, DEMO.maria, DEMO.paciente, 'semana');
    expect(datos.dosis.find((x) => x.id === tomada.id)?.estado).toBeNull();
  });

  it('la acompañante de solo ver lo abre, pero no guarda notas; alguien sin vínculo no lo abre', async () => {
    await expect(datosDelResumen(db, DEMO.laura, DEMO.paciente, 'mes')).resolves.toMatchObject({ paciente: 'María' });
    await expect(guardarNotaConsulta(db, DEMO.laura, DEMO.paciente, null, 'Hola')).rejects.toThrow(AccesoDenegado);
    await expect(datosDelResumen(db, DEMO.rosa, DEMO.paciente, 'mes')).rejects.toThrow(AccesoDenegado);
    await expect(notaConsulta(db, DEMO.rosa, DEMO.paciente, null)).rejects.toThrow(AccesoDenegado);
  });

  it('guardar otra vez agrega una nota nueva: se muestra la más reciente y no se reemplaza nada', async () => {
    await guardarNotaConsulta(db, DEMO.maria, DEMO.paciente, 'cita-neuro', '  ¿Puedo tomar la pastilla con leche?  ');
    await guardarNotaConsulta(db, DEMO.juan, DEMO.paciente, 'cita-neuro', 'Preguntar por el temblor de noche.');
    expect(await notaConsulta(db, DEMO.laura, DEMO.paciente, 'cita-neuro')).toBe('Preguntar por el temblor de noche.');
    expect(await db.todos('SELECT texto, registrado_por FROM nota_consulta ORDER BY creado_en, rowid')).toEqual([
      { texto: '¿Puedo tomar la pastilla con leche?', registrado_por: DEMO.maria },
      { texto: 'Preguntar por el temblor de noche.', registrado_por: DEMO.juan },
    ]);
    expect(await db.primero("SELECT COUNT(*) AS n FROM cola_envio WHERE tabla = 'nota_consulta'")).toEqual({ n: 2 });
    expect((await datosDelResumen(db, DEMO.maria, DEMO.paciente, 'mes')).nota).toBe('Preguntar por el temblor de noche.');
  });

  it('una nota sin cita se ve en una cita que todavía no tiene notas', async () => {
    await guardarNotaConsulta(db, DEMO.maria, DEMO.paciente, null, 'Llevar los estudios.');
    expect(await notaConsulta(db, DEMO.maria, DEMO.paciente, 'cita-neuro')).toBe('Llevar los estudios.');
    await guardarNotaConsulta(db, DEMO.maria, DEMO.paciente, 'cita-neuro', '');
    expect(await notaConsulta(db, DEMO.maria, DEMO.paciente, 'cita-neuro')).toBe('');
  });

  it('no acepta notas muy largas ni una cita de otra persona', async () => {
    await expect(guardarNotaConsulta(db, DEMO.maria, DEMO.paciente, null, 'a'.repeat(2001))).rejects.toThrow('Las notas pueden tener hasta 2000 letras');
    await expect(guardarNotaConsulta(db, DEMO.maria, DEMO.paciente, 'no-existe', 'Hola')).rejects.toThrow();
  });
});
