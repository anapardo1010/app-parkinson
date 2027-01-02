import type { DosisDetalle } from '@/data/repositorio/dosis';
import type { Cita, Tratamiento } from '@/data/repositorio/tratamiento';
import { calcularAdherencia, fueTomada } from '@/features/adherencia/calculo';
import { INSTRUMENTOS, opcionesDePregunta } from '@/features/cuestionarios/definicion';
import { duracionLegible, type PatronOff } from '@/features/off/patron';
import { aFecha, fechaConAnio, fechaISO, nombreMes, sumarDias } from '@/lib/fechas';

/**
 * Resumen para la consulta (spec 006). Funciones puras: no tocan la base de datos.
 * Solo cuenta lo registrado, con su contexto. Nunca interpreta: nada de "va mejor", "está mal" ni semáforos.
 */

export type OpcionPeriodo = 'semana' | 'mes' | 'cita';

/** 'YYYY-MM-DD'. `hasta` es mañana y no se incluye. */
export type Periodo = { opcion: OpcionPeriodo; desde: string; hasta: string };

const DIAS: Record<'semana' | 'mes', number> = { semana: 7, mes: 30 };

/** "Desde mi última cita" si hay una; si no, los últimos 30 días. */
export const periodoInicial = (ultimaCita: string | null): OpcionPeriodo => (ultimaCita ? 'cita' : 'mes');

export function periodoDe(opcion: OpcionPeriodo, ultimaCita: string | null, hoy: Date): Periodo {
  const hasta = fechaISO(sumarDias(hoy, 1));
  if (opcion === 'cita' && ultimaCita) return { opcion, desde: fechaISO(aFecha(ultimaCita)), hasta };
  const dias = DIAS[opcion === 'semana' ? 'semana' : 'mes'];
  return { opcion, desde: fechaISO(sumarDias(hoy, -(dias - 1))), hasta };
}

export type AplicacionEscala = { codigo: string; puntaje: number | null; completadoEn: string };

export type DatosResumen = {
  paciente: string;
  periodo: Periodo;
  /** Fecha y hora de la cita más reciente de un día anterior a hoy. */
  ultimaCita: string | null;
  tratamiento: Tratamiento[];
  dosis: DosisDetalle[];
  /** Inicio de cada off del periodo ('YYYY-MM-DDTHH:MM'). */
  offs: string[];
  patron: PatronOff | null;
  animo: { fecha: string; valor: number }[];
  escalas: AplicacionEscala[];
  proximaCita: Cita | null;
  nota: string | null;
};

export type Seccion = { titulo: string; lineas: string[] };
export type ResumenConsulta = { titulo: string; periodo: string; secciones: Seccion[] };

export const POCOS = 'Hay pocos registros en este periodo.';

/** Para el médico: las siglas de cada escala. */
const SIGLAS: Record<string, string> = { 'gds-15': 'GDS-15', pas: 'PAS' };

const plural = (n: number, uno: string, varios: string) => `${n} ${n === 1 ? uno : varios}`;

/** '08:00' → '8:00' */
const hora = (h: string) => h.replace(/^0(\d)/, '$1');

const nombreCon = (medicamento: string, presentacion: string | null) => (presentacion ? `${medicamento} ${presentacion}` : medicamento);

const lineaTratamiento = (t: Tratamiento) =>
  `${nombreCon(t.medicamento, t.presentacion)} · ${t.cantidad} ${t.unidad} · ${t.horas.map(hora).join(', ')}`;

function seccionesTratamiento(tratamiento: Tratamiento[]): Seccion[] {
  const parkinson = tratamiento.filter((t) => t.esParkinson === 1).map(lineaTratamiento);
  const otros = tratamiento.filter((t) => t.esParkinson !== 1).map(lineaTratamiento);
  return [
    { titulo: 'Tratamiento actual', lineas: parkinson.length ? parkinson : ['No hay medicamentos para el Parkinson registrados.'] },
    ...(otros.length ? [{ titulo: 'Otros medicamentos', lineas: otros }] : []),
  ];
}

function seccionTomas(dosis: DosisDetalle[], ahora: string): Seccion {
  const total = calcularAdherencia(dosis, ahora);
  if (!total.programadas) return { titulo: 'Tomas', lineas: [POCOS] };
  const lineas = [`Tomó ${total.tomadas} de ${total.programadas} dosis.`, `${total.puntuales} a tiempo (dentro de 30 minutos de su hora).`];
  // Por medicamento, los del Parkinson primero.
  const porMedicamento = new Map<string, DosisDetalle[]>();
  for (const d of [...dosis].sort((a, b) => b.esParkinson - a.esParkinson)) {
    const clave = nombreCon(d.medicamento, d.presentacion);
    porMedicamento.set(clave, [...(porMedicamento.get(clave) ?? []), d]);
  }
  if (porMedicamento.size > 1) {
    for (const [nombre, ds] of porMedicamento) {
      const r = calcularAdherencia(ds, ahora);
      if (r.programadas) lineas.push(`${nombre}: tomó ${r.tomadas} de ${r.programadas} · ${r.puntuales} a tiempo`);
    }
  }
  // Sin nombres: solo cuántas registró alguien que no es la persona (constitución §3).
  const observadas = dosis.filter((d) => d.programada <= ahora && fueTomada(d) && d.fuente === 'observado').length;
  if (observadas) lineas.push(observadas === 1 ? '1 toma la registró un acompañante.' : `${observadas} tomas las registró un acompañante.`);
  return { titulo: 'Tomas', lineas };
}

function seccionOff(offs: string[], patron: PatronOff | null): Seccion {
  if (!offs.length) return { titulo: 'Momentos off', lineas: ['No hay momentos off registrados en este periodo.'] };
  const franjas = { manana: 0, tarde: 0, noche: 0 };
  for (const o of offs) {
    const h = aFecha(o).getHours();
    if (h >= 6 && h < 12) franjas.manana++;
    else if (h >= 12 && h < 19) franjas.tarde++;
    else franjas.noche++;
  }
  return {
    titulo: 'Momentos off',
    lineas: [
      `${plural(offs.length, 'momento off registrado', 'momentos off registrados')}.`,
      `Por la mañana (6 a 12 h): ${franjas.manana} · Por la tarde (12 a 19 h): ${franjas.tarde} · Por la noche (19 a 6 h): ${franjas.noche}`,
      ...(patron
        ? [`La mitad, entre ${duracionLegible(patron.p25)} y ${duracionLegible(patron.p75)} después de una toma para el Parkinson.`,
          `Tiempo más común (mediana): ${duracionLegible(patron.mediana)}.`]
        : ['Hay pocos registros para calcular el tiempo desde la toma.']),
    ],
  };
}

/** Puntaje más alto posible de una escala, según su archivo de configuración. */
function puntajeMaximo(codigo: string): number | null {
  const inst = INSTRUMENTOS.find((i) => i.codigo === codigo);
  if (!inst) return null;
  return inst.preguntas.reduce((suma, p) => suma + Math.max(0, ...opcionesDePregunta(inst, p).map((o) => o.valor ?? 0)), 0);
}

function seccionAnimo(animo: DatosResumen['animo'], escalas: AplicacionEscala[]): Seccion {
  const lineas: string[] = [];
  if (!animo.length) lineas.push(POCOS);
  else {
    // PROVISIONAL (lo definen neurólogo y psicólogo): en el diario de 1 a 5, 4 y 5 son días buenos, 3 regular, 1 y 2 difíciles.
    const dias = { buenos: 0, regulares: 0, dificiles: 0 };
    for (const a of animo) {
      const v = Math.round(a.valor);
      if (v >= 4) dias.buenos++;
      else if (v === 3) dias.regulares++;
      else dias.dificiles++;
    }
    lineas.push(`Días buenos: ${dias.buenos} · Regulares: ${dias.regulares} · Difíciles: ${dias.dificiles} (${plural(animo.length, 'día', 'días')} con registro).`);
  }
  if (!escalas.length) lineas.push('No contestó el GDS-15 ni el PAS en este periodo.');
  for (const e of escalas) {
    const f = aFecha(e.completadoEn);
    const cuando = `el ${f.getDate()} de ${nombreMes(f.getMonth())}`;
    const maximo = puntajeMaximo(e.codigo);
    const siglas = SIGLAS[e.codigo] ?? e.codigo;
    lineas.push(e.puntaje === null ? `${siglas}: sin puntaje, ${cuando}.` : `${siglas}: ${e.puntaje}${maximo !== null ? ` de ${maximo}` : ''}, ${cuando}.`);
  }
  return { titulo: 'Ánimo', lineas };
}

/** Lo que dicen la pantalla y el PDF, en el mismo orden. `ahora`: 'YYYY-MM-DDTHH:MM'. */
export function armarResumen(d: DatosResumen, ahora: string): ResumenConsulta {
  const hoy = sumarDias(aFecha(d.periodo.hasta), -1);
  return {
    titulo: `Resumen para la consulta · ${d.paciente}`,
    periodo: `Del ${fechaConAnio(aFecha(d.periodo.desde))} al ${fechaConAnio(hoy)}`,
    secciones: [
      ...seccionesTratamiento(d.tratamiento),
      seccionTomas(d.dosis, ahora),
      seccionOff(d.offs, d.patron),
      seccionAnimo(d.animo, d.escalas),
    ],
  };
}
