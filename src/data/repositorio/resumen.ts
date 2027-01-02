import { AplicacionEscala, DatosResumen, OpcionPeriodo, periodoDe, periodoInicial } from '@/features/resumen/calculo';
import { fechaISO } from '@/lib/fechas';
import { nuevoId } from '@/lib/id';
import type { Db } from '../db/tipos';
import { registrarFila } from './cola';
import { serieAnimo } from './cuestionarios';
import { dosisEnRango } from './dosis';
import { resumenOff } from './off';
import { bitacora, exigir } from './permisos';
import { citasProximas, tratamientoActual } from './tratamiento';

/* ============ Resumen para la consulta (spec 006) ============ */

export const MAXIMO_NOTA = 2000;

/** Escalas que se muestran con su puntaje, porque el resumen es para el médico. */
const ESCALAS_DEL_RESUMEN = ['gds-15', 'pas'];

/**
 * Fecha y hora de la cita más reciente de un día anterior a hoy. La de hoy no cuenta: es la consulta para la que se
 * prepara el resumen.
 */
export async function ultimaCitaPasada(db: Db, usuarioId: string, pacienteId: string): Promise<string | null> {
  await exigir(db, usuarioId, pacienteId, 'ver');
  const fila = await db.primero<{ fecha_hora: string }>(
    'SELECT fecha_hora FROM cita WHERE paciente_id = ? AND eliminado_en IS NULL AND fecha_hora < ? ORDER BY fecha_hora DESC LIMIT 1',
    [pacienteId, fechaISO(new Date())],
  );
  return fila?.fecha_hora ?? null;
}

async function notaMasReciente(db: Db, pacienteId: string, citaId: string | null) {
  const fila = await db.primero<{ texto: string }>(
    `SELECT texto FROM nota_consulta WHERE paciente_id = ? AND cita_id IS ? AND eliminado_en IS NULL
      ORDER BY creado_en DESC, rowid DESC LIMIT 1`,
    [pacienteId, citaId],
  );
  return fila?.texto ?? null;
}

/** Las notas vigentes para esa cita: la más reciente. Si la cita no tiene, las que se guardaron sin cita. */
export async function notaConsulta(db: Db, usuarioId: string, pacienteId: string, citaId: string | null): Promise<string | null> {
  await exigir(db, usuarioId, pacienteId, 'ver');
  const deLaCita = citaId ? await notaMasReciente(db, pacienteId, citaId) : null;
  return deLaCita ?? (await notaMasReciente(db, pacienteId, null));
}

/** Guarda las notas para el médico. Nunca reemplaza: agrega una fila, y la más reciente es la que vale. */
export async function guardarNotaConsulta(db: Db, usuarioId: string, pacienteId: string, citaId: string | null, texto: string) {
  await exigir(db, usuarioId, pacienteId, 'registrar');
  const limpio = texto.trim();
  if (limpio.length > MAXIMO_NOTA) throw new Error(`Las notas pueden tener hasta ${MAXIMO_NOTA} letras`);
  if (citaId) {
    const cita = await db.primero('SELECT id FROM cita WHERE id = ? AND paciente_id = ? AND eliminado_en IS NULL', [citaId, pacienteId]);
    if (!cita) throw new Error('No encontramos esa cita');
  }
  const id = nuevoId();
  await db.transaccion(async () => {
    await registrarFila(db, usuarioId, 'nota_consulta', {
      id, paciente_id: pacienteId, cita_id: citaId, texto: limpio,
      registrado_por: usuarioId, // provisional: al subir lo calcula la base
    });
    await bitacora(db, usuarioId, pacienteId, 'crear', 'nota_consulta', id);
  });
  return id;
}

/** Todo lo que muestra el resumen. `opcion` nula: desde la última cita, o 30 días si no hay. */
export async function datosDelResumen(db: Db, usuarioId: string, pacienteId: string, opcion: OpcionPeriodo | null): Promise<DatosResumen> {
  await exigir(db, usuarioId, pacienteId, 'ver');
  const ultimaCita = await ultimaCitaPasada(db, usuarioId, pacienteId);
  const periodo = periodoDe(opcion ?? periodoInicial(ultimaCita), ultimaCita, new Date());
  const { desde, hasta } = periodo;
  const paciente = await db.primero<{ nombre_preferido: string }>('SELECT nombre_preferido FROM paciente WHERE id = ?', [pacienteId]);
  const off = await resumenOff(db, usuarioId, pacienteId, desde, hasta);
  const escalas = await db.todos<AplicacionEscala>(
    `SELECT i.codigo, a.puntaje, a.completado_en AS completadoEn FROM aplicacion a JOIN instrumento i ON i.id = a.instrumento_id
      WHERE a.paciente_id = ? AND a.fuente = 'paciente' AND a.eliminado_en IS NULL AND i.codigo IN (${ESCALAS_DEL_RESUMEN.map(() => '?').join(', ')})
        AND a.completado_en >= ? AND a.completado_en < ?
      ORDER BY a.completado_en, a.rowid`,
    [pacienteId, ...ESCALAS_DEL_RESUMEN, desde, hasta],
  );
  const proximaCita = (await citasProximas(db, usuarioId, pacienteId))[0] ?? null;
  return {
    paciente: paciente?.nombre_preferido ?? '',
    periodo,
    ultimaCita,
    tratamiento: await tratamientoActual(db, usuarioId, pacienteId),
    dosis: await dosisEnRango(db, usuarioId, pacienteId, desde, hasta),
    offs: off.offs.map((o) => o.ocurridoEn),
    patron: off.patron,
    animo: await serieAnimo(db, usuarioId, pacienteId, desde, hasta),
    escalas,
    proximaCita,
    nota: await notaConsulta(db, usuarioId, pacienteId, proximaCita?.id ?? null),
  };
}
