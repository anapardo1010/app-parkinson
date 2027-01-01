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
import { armarResumen, DatosResumen, periodoDe, periodoInicial, POCOS, ResumenConsulta } from '@/features/resumen/calculo';
import { compartirCon, type Dependencias } from '@/features/resumen/compartir';
import { htmlDelResumen } from '@/features/resumen/pdf';
import { aFecha, fechaHoraISO, fechaISO, sumarDias } from '@/lib/fechas';
import type { DosisDetalle, Tratamiento } from '@/data/repositorio';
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

/* ---------- Cálculo (funciones puras) ---------- */

const HOY = new Date(2027, 0, 20, 12, 0);
const AHORA = '2027-01-20T12:00';
const base: DatosResumen = {
  paciente: 'María', periodo: periodoDe('mes', null, HOY), ultimaCita: null, tratamiento: [], dosis: [], offs: [], patron: null,
  animo: [], escalas: [], proximaCita: null, nota: null,
};
const tratamiento = (medicamento: string, presentacion: string | null, horas: string[], esParkinson: 0 | 1): Tratamiento => ({
  id: medicamento, medicamentoId: medicamento, medicamento, presentacion, cantidad: 1, unidad: 'tableta', horas, esParkinson,
});
let n = 0;
const dosis = (programada: string, estado: DosisDetalle['estado'], minutosTarde = 0, extra: Partial<DosisDetalle> = {}): DosisDetalle => {
  const [f, h] = programada.split('T');
  const real = new Date(aFecha(programada).getTime() + minutosTarde * 60000);
  return {
    id: `d${n++}`, programada: `${f}T${h}`, estado, horaReal: estado && estado !== 'no_tomada' ? fechaHoraISO(real) : null,
    medicamento: 'Levodopa/Carbidopa', presentacion: '100/25 mg', cantidad: 1, unidad: 'tableta', registradoPor: null,
    fuente: estado ? 'paciente' : null, esParkinson: 1, ...extra,
  };
};

/** 56 dosis pasadas (8 días × 7), 52 tomadas, 48 a tiempo, 12 registradas por un acompañante, y una de hoy más tarde. */
function dosisConocidas() {
  const lista: DosisDetalle[] = [];
  for (let i = 0; i < 56; i++) {
    const dia = fechaISO(sumarDias(HOY, -8 + Math.floor(i / 7)));
    const programada = `${dia}T${String(6 + (i % 7) * 2).padStart(2, '0')}:00`;
    const estado = i < 4 ? 'no_tomada' : 'tomada';
    lista.push(dosis(programada, estado, i >= 4 && i < 8 ? 45 : 10, { fuente: i >= 44 ? 'observado' : 'paciente' }));
  }
  lista.push(dosis('2027-01-20T23:59', null));
  return lista;
}

const textos = (r: ResumenConsulta) => [r.titulo, r.periodo, ...r.secciones.flatMap((s) => [s.titulo, ...s.lineas])];
const lineas = (r: ResumenConsulta, titulo: string) => r.secciones.find((s) => s.titulo === titulo)?.lineas;

const PALABRAS_DE_INTERPRETACION = [
  'mejor', 'mejoró', 'peor', 'empeoró', 'bien', 'mal', 'estable', 'bajó', 'subió', 'normal', 'anormal', 'depresión', 'depresivo',
  'ansiedad', 'ansioso', 'grave', 'preocupante', 'riesgo', 'alerta', 'bueno', 'buena', 'baja', 'alta',
];

describe('resumen: cálculo', () => {
  it('arma el periodo', () => {
    expect(periodoDe('semana', null, HOY)).toEqual({ opcion: 'semana', desde: '2027-01-14', hasta: '2027-01-21' });
    expect(periodoDe('mes', null, HOY)).toEqual({ opcion: 'mes', desde: '2026-12-22', hasta: '2027-01-21' });
    expect(periodoDe('cita', '2027-01-05T10:00', HOY)).toEqual({ opcion: 'cita', desde: '2027-01-05', hasta: '2027-01-21' });
    expect(periodoDe('cita', null, HOY)).toEqual({ opcion: 'cita', desde: '2026-12-22', hasta: '2027-01-21' });
    expect(periodoInicial(null)).toBe('mes');
    expect(periodoInicial('2027-01-05T10:00')).toBe('cita');
  });

  it('título y periodo', () => {
    const r = armarResumen(base, AHORA);
    expect(r.titulo).toBe('Resumen para la consulta · María');
    expect(r.periodo).toBe('Del 22 de diciembre de 2026 al 20 de enero de 2027');
  });

  it('tratamiento: los de Parkinson primero y luego los demás', () => {
    const r = armarResumen({ ...base, tratamiento: [
      tratamiento('Aspirina', '100 mg', ['09:00'], 0),
      tratamiento('Levodopa/Carbidopa', '100/25 mg', ['08:00', '14:00', '20:00'], 1),
    ] }, AHORA);
    expect(r.secciones.map((s) => s.titulo)).toEqual(['Tratamiento actual', 'Otros medicamentos', 'Tomas', 'Momentos off', 'Ánimo']);
    expect(lineas(r, 'Tratamiento actual')).toEqual(['Levodopa/Carbidopa 100/25 mg · 1 tableta · 8:00, 14:00, 20:00']);
    expect(lineas(r, 'Otros medicamentos')).toEqual(['Aspirina 100 mg · 1 tableta · 9:00']);
    expect(armarResumen(base, AHORA).secciones.map((s) => s.titulo)).not.toContain('Otros medicamentos');
  });

  it('tomas: cuenta las de la prueba y no la que aún no toca', () => {
    const r = armarResumen({ ...base, dosis: dosisConocidas() }, AHORA);
    expect(lineas(r, 'Tomas')).toEqual([
      'Tomó 52 de 56 dosis.',
      '48 a tiempo (dentro de 30 minutos de su hora).',
      '12 tomas las registró un acompañante.',
    ]);
  });

  it('un acompañante que marcó una dosis como no tomada no cuenta como toma registrada por él', () => {
    const ds = [dosis('2027-01-19T08:00', 'tomada', 0, { fuente: 'observado' }), dosis('2027-01-19T14:00', 'no_tomada', 0, { fuente: 'observado' })];
    expect(lineas(armarResumen({ ...base, dosis: ds }, AHORA), 'Tomas')).toContain('1 toma la registró un acompañante.');
  });

  it('tomas por medicamento cuando hay más de uno', () => {
    const otras = [dosis('2027-01-19T09:00', 'tomada', 0, { medicamento: 'Aspirina', presentacion: '100 mg', esParkinson: 0 }),
      dosis('2027-01-18T09:00', 'no_tomada', 0, { medicamento: 'Aspirina', presentacion: '100 mg', esParkinson: 0 })];
    const r = armarResumen({ ...base, dosis: [...dosisConocidas(), ...otras] }, AHORA);
    expect(lineas(r, 'Tomas')).toEqual([
      'Tomó 53 de 58 dosis.',
      '49 a tiempo (dentro de 30 minutos de su hora).',
      'Levodopa/Carbidopa 100/25 mg: tomó 52 de 56 · 48 a tiempo',
      'Aspirina 100 mg: tomó 1 de 2 · 1 a tiempo',
      '12 tomas las registró un acompañante.',
    ]);
  });

  it('momentos off: cuántos, a qué horas y cuánto después de la toma', () => {
    const offs = ['07:00', '10:30', '13:00', '15:00', '21:00'].map((h) => `2027-01-15T${h}`);
    const r = armarResumen({ ...base, offs, patron: { muestras: 5, mediana: 200, p25: 180, p75: 240, minutos: [] } }, AHORA);
    expect(lineas(r, 'Momentos off')).toEqual([
      '5 momentos off registrados.',
      'Por la mañana (6 a 12 h): 2 · Por la tarde (12 a 19 h): 2 · Por la noche (19 a 6 h): 1',
      'La mitad, entre 3 h y 4 h después de una toma para el Parkinson.',
      'Tiempo más común (mediana): 3 h 20 min.',
    ]);
    expect(lineas(armarResumen({ ...base, offs: ['2027-01-15T03:00'] }, AHORA), 'Momentos off')).toEqual([
      '1 momento off registrado.',
      'Por la mañana (6 a 12 h): 0 · Por la tarde (12 a 19 h): 0 · Por la noche (19 a 6 h): 1',
      'Hay pocos registros para calcular el tiempo desde la toma.',
    ]);
  });

  it('ánimo: días del diario y cuestionarios con su puntaje y rango', () => {
    const animo = [5, 4, 3, 2, 1, 4.4].map((valor, i) => ({ fecha: `2027-01-1${i}`, valor }));
    const escalas = [
      { codigo: 'gds-15', puntaje: 6, completadoEn: '2027-01-10T18:00' },
      { codigo: 'pas', puntaje: 20, completadoEn: '2027-01-12T18:00' },
    ];
    expect(lineas(armarResumen({ ...base, animo, escalas }, AHORA), 'Ánimo')).toEqual([
      'Días buenos: 3 · Regulares: 1 · Difíciles: 2 (6 días con registro).',
      'GDS-15: 6 de 15, el 10 de enero.',
      'PAS: 20 de 48, el 12 de enero.',
    ]);
  });

  it('sin datos: cada sección lo dice, sin números vacíos', () => {
    const r = armarResumen(base, AHORA);
    expect(lineas(r, 'Tratamiento actual')).toEqual(['No hay medicamentos para el Parkinson registrados.']);
    expect(lineas(r, 'Tomas')).toEqual([POCOS]);
    expect(lineas(r, 'Momentos off')).toEqual(['No hay momentos off registrados en este periodo.']);
    expect(lineas(r, 'Ánimo')).toEqual([POCOS, 'No contestó el GDS-15 ni el PAS en este periodo.']);
    expect(POCOS).toBe('Hay pocos registros en este periodo.');
    for (const t of textos(r)) expect(t).not.toMatch(/NaN|undefined|null/);
  });

  it('ningún texto interpreta los datos', () => {
    const lleno: DatosResumen = {
      ...base, dosis: dosisConocidas(), tratamiento: [tratamiento('Levodopa', null, ['08:00'], 1), tratamiento('Aspirina', null, ['09:00'], 0)],
      offs: ['2027-01-15T10:00'], patron: { muestras: 5, mediana: 200, p25: 180, p75: 240, minutos: [] },
      animo: [{ fecha: '2027-01-15', valor: 1 }, { fecha: '2027-01-16', valor: 5 }],
      escalas: [{ codigo: 'gds-15', puntaje: 15, completadoEn: '2027-01-10T18:00' }],
    };
    for (const r of [armarResumen(lleno, AHORA), armarResumen(base, AHORA)]) {
      const palabras = textos(r).join(' ').toLowerCase().split(/[^a-záéíóúüñ]+/);
      expect(palabras.filter((p) => PALABRAS_DE_INTERPRETACION.includes(p))).toEqual([]);
    }
  });
});

/* ---------- PDF ---------- */

describe('resumen: PDF', () => {
  const lleno = () => armarResumen({
    ...base, dosis: dosisConocidas(), tratamiento: [tratamiento('Levodopa/Carbidopa', '100/25 mg', ['08:00', '14:00'], 1)],
    offs: ['2027-01-15T10:00'], animo: [{ fecha: '2027-01-15', valor: 4 }],
    escalas: [{ codigo: 'gds-15', puntaje: 6, completadoEn: '2027-01-10T18:00' }],
  }, AHORA);
  const escapar = (t: string) => t.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

  it('tiene lo mismo que la pantalla, en el mismo orden', () => {
    const r = lleno();
    const html = htmlDelResumen(r, null, HOY);
    let desde = 0;
    for (const t of textos(r)) {
      const i = html.indexOf(escapar(t), desde);
      expect([t, i >= 0]).toEqual([t, true]);
      desde = i;
    }
    expect(html).toContain('Hecho con Tulipán el 20 de enero de 2027. Solo muestra lo que se registró en la app.');
    expect(html).toContain('<meta charset="utf-8">');
  });

  it('las notas van al final y escapadas; sin notas no hay sección', () => {
    const r = lleno();
    const html = htmlDelResumen(r, '<b>Dosis & "hora"</b>', HOY);
    expect(html).toContain('Notas para el médico');
    expect(html).toContain('&lt;b&gt;Dosis &amp; &quot;hora&quot;&lt;/b&gt;');
    expect(html).not.toContain('<b>Dosis');
    expect(htmlDelResumen(r, null, HOY)).not.toContain('Notas para el médico');
    expect(htmlDelResumen(r, '   ', HOY)).not.toContain('Notas para el médico');
  });

  it('no pide nada de internet', () => {
    const html = htmlDelResumen(lleno(), 'Ver https://ejemplo.test', HOY).replace('https://ejemplo.test', '');
    for (const externo of ['http', 'src=', '@import', 'url(']) expect(html).not.toContain(externo);
  });

  const dependencias = (cambios: Partial<Dependencias> = {}) => {
    const d = {
      preguntar: jest.fn(async () => true),
      imprimir: jest.fn(async () => 'file:///cache/resumen.pdf'),
      compartir: jest.fn(async () => {}),
      borrar: jest.fn(),
      limpiar: jest.fn(),
      ...cambios,
    };
    return d;
  };

  it('pide confirmación con el aviso de salud y borra el PDF después de compartir', async () => {
    const d = dependencias();
    await compartirCon(d, lleno(), null);
    expect(d.preguntar).toHaveBeenCalledWith('Enviar como PDF', 'Este documento tiene datos de su salud. Compártalo solo con su médico.', 'Enviar', 'Cancelar');
    expect(d.compartir).toHaveBeenCalledWith('file:///cache/resumen.pdf');
    expect(d.borrar).toHaveBeenCalledWith('file:///cache/resumen.pdf');
  });

  it('también lo borra si compartir falla o se cierra sin elegir', async () => {
    const d = dependencias({ compartir: jest.fn(async () => { throw new Error('cancelado'); }) });
    await expect(compartirCon(d, lleno(), null)).rejects.toThrow('cancelado');
    expect(d.borrar).toHaveBeenCalledWith('file:///cache/resumen.pdf');
  });

  it('antes de armar otro PDF borra los que hayan quedado (la app se cerró mientras se compartía)', async () => {
    const orden: string[] = [];
    const d = dependencias({ limpiar: jest.fn(() => { orden.push('limpiar'); }), imprimir: jest.fn(async () => { orden.push('imprimir'); return 'file:///cache/otro.pdf'; }) });
    await compartirCon(d, lleno(), null);
    expect(orden).toEqual(['limpiar', 'imprimir']);
  });

  it('si la persona cancela, no se arma ningún archivo', async () => {
    const d = dependencias({ preguntar: jest.fn(async () => false) });
    await compartirCon(d, lleno(), null);
    expect(d.imprimir).not.toHaveBeenCalled();
    expect(d.compartir).not.toHaveBeenCalled();
  });
});
