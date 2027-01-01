import { MedicamentoCatalogo, mismoMedicamento } from '@/features/tratamiento/buscar';
import { fechaISO } from '@/lib/fechas';
import { nuevoId } from '@/lib/id';
import type { Db } from '../db/tipos';
import { registrarFila } from './cola';
import { asegurarDosis } from './dosis';
import { bitacora, exigir } from './permisos';
import { localAhora } from './utilidades';

/* ============ Tratamiento y citas ============ */

export type Tratamiento = { id: string; medicamentoId: string; medicamento: string; presentacion: string | null; cantidad: number; unidad: string; horas: string[]; esParkinson: 0 | 1 };

export async function tratamientoActual(db: Db, usuarioId: string, pacienteId: string): Promise<Tratamiento[]> {
  await exigir(db, usuarioId, pacienteId, 'ver');
  const hoy = fechaISO(new Date());
  const prescripciones = await db.todos<Omit<Tratamiento, 'horas'>>(
    `SELECT p.id, p.medicamento_id AS medicamentoId, m.nombre_generico AS medicamento, m.presentacion, p.dosis_cantidad AS cantidad, p.unidad_codigo AS unidad, m.es_parkinson AS esParkinson
       FROM prescripcion p JOIN medicamento m ON m.id = p.medicamento_id
      WHERE p.paciente_id = ? AND p.eliminado_en IS NULL AND (p.fecha_fin IS NULL OR p.fecha_fin >= ?)
      ORDER BY m.nombre_generico`,
    [pacienteId, hoy],
  );
  const horarios = await db.todos<{ prescripcion_id: string; hora: string }>(
    'SELECT prescripcion_id, hora FROM horario_toma WHERE paciente_id = ? AND eliminado_en IS NULL ORDER BY hora',
    [pacienteId],
  );
  return prescripciones.map((p) => ({ ...p, horas: horarios.filter((h) => h.prescripcion_id === p.id).map((h) => h.hora) }));
}

export type Cita = { id: string; especialidadCodigo: string | null; especialidad: string; medico: string | null; lugar: string | null; fecha_hora: string };

export async function citasProximas(db: Db, usuarioId: string, pacienteId: string): Promise<Cita[]> {
  await exigir(db, usuarioId, pacienteId, 'ver');
  return db.todos<Cita>(
    `SELECT c.id, c.especialidad_codigo AS especialidadCodigo, COALESCE(e.etiqueta, c.especialidad_otra, 'Cita médica') AS especialidad, c.medico, c.lugar, c.fecha_hora
       FROM cita c LEFT JOIN especialidad e ON e.codigo = c.especialidad_codigo
      WHERE c.paciente_id = ? AND c.eliminado_en IS NULL AND c.fecha_hora >= ?
      ORDER BY c.fecha_hora`,
    [pacienteId, fechaISO(new Date())],
  );
}

export type Opcion = { codigo: string; etiqueta: string };
export type { MedicamentoCatalogo };

/** Los que puede elegir esta persona: el catálogo general y lo que se escribió para este paciente. */
export async function catalogoMedicamentos(db: Db, usuarioId: string, pacienteId: string): Promise<MedicamentoCatalogo[]> {
  await exigir(db, usuarioId, pacienteId, 'ver');
  const filas = await db.todos<Omit<MedicamentoCatalogo, 'propio'> & { propio: number }>(
    `SELECT id, nombre_generico AS nombre, nombre_comercial AS comercial, presentacion, paciente_id IS NOT NULL AS propio
       FROM medicamento WHERE eliminado_en IS NULL AND (paciente_id IS NULL OR paciente_id = ?)
      ORDER BY propio DESC, nombre_generico, presentacion LIKE '%prolongada%', CAST(presentacion AS REAL), presentacion`,
    [pacienteId],
  );
  return filas.map((m) => ({ ...m, propio: m.propio === 1 }));
}

export async function opcionesDe(db: Db, catalogo: 'unidad_dosis' | 'especialidad') {
  return db.todos<Opcion>(`SELECT codigo, etiqueta FROM ${catalogo} WHERE activo = 1 ORDER BY orden`);
}

/** Un medicamento de la lista (`medicamentoId`) o uno que escribió la persona (`otro`). `esParkinson`: lo que ella contestó. */
export type PrescripcionNueva = { cantidad: number; unidad: string; horas: string[] } &
  ({ medicamentoId: string } | { otro: { nombre: string; presentacion: string | null; esParkinson?: boolean } });

const limpiar = (t: string | null | undefined) => (t ?? '').replace(/\s+/g, ' ').trim();

/** Id del medicamento que se receta. Lo escrito se guarda ligado al paciente, o se reutiliza si ya estaba (también en el catálogo). Dentro de una transacción. */
async function medicamentoDe(db: Db, usuarioId: string, pacienteId: string, p: PrescripcionNueva): Promise<string> {
  const lista = await catalogoMedicamentos(db, usuarioId, pacienteId);
  if ('medicamentoId' in p) {
    if (!lista.some((m) => m.id === p.medicamentoId)) throw new Error('No encontramos ese medicamento');
    return p.medicamentoId;
  }
  const otro = { nombre: limpiar(p.otro.nombre), presentacion: limpiar(p.otro.presentacion) || null };
  if (!otro.nombre) throw new Error('Escriba el nombre del medicamento');
  const ya = lista.find((m) => mismoMedicamento(m, otro));
  if (ya) return ya.id;
  const id = nuevoId();
  await registrarFila(db, usuarioId, 'medicamento', {
    id, paciente_id: pacienteId, nombre_generico: otro.nombre, presentacion: otro.presentacion, es_parkinson: !!p.otro.esParkinson,
  });
  await bitacora(db, usuarioId, pacienteId, 'crear', 'medicamento', id);
  return id;
}

/** Agrega un medicamento con sus horarios. Las dosis empiezan a contar desde este momento. */
export async function agregarPrescripcion(db: Db, usuarioId: string, pacienteId: string, p: PrescripcionNueva) {
  await exigir(db, usuarioId, pacienteId, 'registrar');
  if (!p.horas.length) throw new Error('Elija al menos un horario');
  const id = nuevoId();
  await db.transaccion(async () => {
    const medicamentoId = await medicamentoDe(db, usuarioId, pacienteId, p);
    await registrarFila(db, usuarioId, 'prescripcion', {
      id, paciente_id: pacienteId, medicamento_id: medicamentoId, dosis_cantidad: p.cantidad, unidad_codigo: p.unidad,
      fecha_inicio: localAhora(), registrado_por: usuarioId,
    });
    for (const hora of Array.from(new Set(p.horas)).sort()) {
      await registrarFila(db, usuarioId, 'horario_toma', { id: nuevoId(), paciente_id: pacienteId, prescripcion_id: id, hora });
    }
    await bitacora(db, usuarioId, pacienteId, 'crear', 'prescripcion', id);
  });
  await asegurarDosis(db, pacienteId, new Date(), 2, usuarioId);
  return id;
}

/** `especialidad` es de la lista; `especialidadOtra`, la que escribió la persona. Va una de las dos. */
export type CitaNueva = { especialidad: string | null; especialidadOtra?: string | null; fechaHora: string; medico: string | null; lugar: string | null };

export async function agregarCita(db: Db, usuarioId: string, pacienteId: string, c: CitaNueva) {
  await exigir(db, usuarioId, pacienteId, 'registrar');
  const otra = limpiar(c.especialidadOtra) || null;
  if (!c.especialidad === !otra) throw new Error('Elija una especialidad o escríbala');
  const id = nuevoId();
  await db.transaccion(async () => {
    await registrarFila(db, usuarioId, 'cita', {
      id, paciente_id: pacienteId, especialidad_codigo: c.especialidad, especialidad_otra: otra, medico: c.medico || null, lugar: c.lugar || null,
      fecha_hora: c.fechaHora, recordatorio_minutos: 1440, registrado_por: usuarioId,
    });
    await bitacora(db, usuarioId, pacienteId, 'crear', 'cita', id);
  });
  return id;
}

export type PrimerosPasos = { perfil: boolean; medicamentos: boolean; cita: boolean };

/** Lo que falta para que la app le sea útil a una persona que acaba de instalarla. */
export async function primerosPasos(db: Db, usuarioId: string, pacienteId: string): Promise<PrimerosPasos> {
  await exigir(db, usuarioId, pacienteId, 'ver');
  const cuenta = async (sql: string) => ((await db.primero<{ n: number }>(sql, [pacienteId]))?.n ?? 0) > 0;
  return {
    perfil: await cuenta(
      `SELECT COUNT(*) AS n FROM aplicacion a JOIN instrumento i ON i.id = a.instrumento_id
        WHERE a.paciente_id = ? AND i.codigo = 'perfil-inicial' AND a.eliminado_en IS NULL`,
    ),
    medicamentos: await cuenta('SELECT COUNT(*) AS n FROM prescripcion WHERE paciente_id = ? AND eliminado_en IS NULL'),
    cita: await cuenta('SELECT COUNT(*) AS n FROM cita WHERE paciente_id = ? AND eliminado_en IS NULL'),
  };
}
