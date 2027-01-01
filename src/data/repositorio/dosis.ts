import { DosisConEstado, EstadoToma } from '@/features/adherencia/calculo';
import { fuenteDeRegistro } from '@/features/permisos/permisos';
import { fechaISO, sumarDias } from '@/lib/fechas';
import { idDosis, nuevoId } from '@/lib/id';
import type { Db } from '../db/tipos';
import { insertar } from '../semilla';
import { asegurarEnCola, cambiarFila, registrarFila } from './cola';
import { bitacora, exigir } from './permisos';
import { contextoDeUsuario } from './sesion';
import { localAhora } from './utilidades';

/* ============ Dosis y adherencia ============ */

/**
 * Crea las dosis programadas de los próximos días a partir de los horarios activos. Con `usuarioId` (alguien que
 * puede registrar) también las anota para subirlas; sin él solo quedan en este celular.
 */
export async function asegurarDosis(db: Db, pacienteId: string, desde: Date, dias: number, usuarioId?: string) {
  const horarios = await db.todos<{ id: string; hora: string; dias_semana: string; fecha_inicio: string; fecha_fin: string | null }>(
    `SELECT h.id, h.hora, h.dias_semana, p.fecha_inicio, p.fecha_fin
       FROM horario_toma h JOIN prescripcion p ON p.id = h.prescripcion_id
      WHERE h.paciente_id = ? AND h.eliminado_en IS NULL AND p.eliminado_en IS NULL`,
    [pacienteId],
  );
  const nuevas: { id: string; paciente_id: string; horario_toma_id: string; fecha_hora_programada: string }[] = [];
  for (let i = 0; i < dias; i++) {
    const dia = sumarDias(desde, i);
    const fecha = fechaISO(dia);
    for (const h of horarios) {
      if (!h.dias_semana.includes(String(dia.getDay()))) continue;
      const programada = `${fecha}T${h.hora}`;
      // fecha_inicio puede traer hora: un tratamiento agregado a las 10:30 no genera la dosis de las 8:00 de ese día.
      if (programada < h.fecha_inicio || (h.fecha_fin && h.fecha_fin < fecha)) continue;
      // Se busca por horario y momento, no por id: el id de una dosis puede cambiar en la nube (spec 021).
      const existe = await db.primero('SELECT id FROM dosis_programada WHERE horario_toma_id = ? AND fecha_hora_programada = ?', [h.id, programada]);
      if (!existe) nuevas.push({ id: idDosis(h.id, programada), paciente_id: pacienteId, horario_toma_id: h.id, fecha_hora_programada: programada });
    }
  }
  if (!nuevas.length) return;
  await db.transaccion(async () => {
    for (const d of nuevas) {
      const llego = await db.primero('SELECT id FROM dosis_programada WHERE horario_toma_id = ? AND fecha_hora_programada = ?', [d.horario_toma_id, d.fecha_hora_programada]);
      if (llego) continue; // la trajo la sincronización mientras tanto
      if (usuarioId) await registrarFila(db, usuarioId, 'dosis_programada', d);
      else await insertar(db, 'dosis_programada', d);
    }
  });
}

/** Dosis de hoy y mañana de todas las personas que ve este usuario. Se llama al abrir la app y al sincronizar. */
export async function prepararDosis(db: Db, usuarioId: string) {
  const { pacientes } = await contextoDeUsuario(db, usuarioId);
  // Quien solo puede ver las genera para su pantalla, pero la nube no se las acepta.
  for (const p of pacientes) await asegurarDosis(db, p.pacienteId, new Date(), 2, p.puedeRegistrar ? usuarioId : undefined);
}

export type DosisDetalle = DosisConEstado & {
  medicamento: string;
  presentacion: string | null;
  cantidad: number;
  unidad: string;
  registradoPor: string | null;
  fuente: 'paciente' | 'observado' | null;
  esParkinson: 0 | 1;
};

const SQL_DOSIS = `
  SELECT d.id, d.fecha_hora_programada AS programada,
         m.nombre_generico AS medicamento, m.presentacion, p.dosis_cantidad AS cantidad, p.unidad_codigo AS unidad,
         r.estado_toma_codigo AS estado, r.hora_real AS horaReal, r.motivo_omision_codigo AS motivo,
         u.nombre AS registradoPor, r.fuente, m.es_parkinson AS esParkinson
    FROM dosis_programada d
    JOIN horario_toma h ON h.id = d.horario_toma_id
    JOIN prescripcion p ON p.id = h.prescripcion_id
    JOIN medicamento m ON m.id = p.medicamento_id
    LEFT JOIN registro_toma r ON r.id = (
         SELECT r2.id FROM registro_toma r2
          WHERE r2.dosis_programada_id = d.id AND r2.eliminado_en IS NULL
          ORDER BY r2.creado_en DESC, r2.rowid DESC LIMIT 1)
    LEFT JOIN usuario u ON u.id = r.registrado_por
   WHERE d.paciente_id = ? AND d.eliminado_en IS NULL`;

export async function dosisEnRango(db: Db, usuarioId: string, pacienteId: string, desde: string, hasta: string) {
  await exigir(db, usuarioId, pacienteId, 'ver');
  return db.todos<DosisDetalle>(
    `${SQL_DOSIS} AND d.fecha_hora_programada >= ? AND d.fecha_hora_programada < ?
     ORDER BY d.fecha_hora_programada, m.nombre_generico`,
    [pacienteId, desde, hasta],
  );
}

export async function obtenerDosis(db: Db, usuarioId: string, dosisId: string) {
  const fila = await db.primero<{ paciente_id: string }>('SELECT paciente_id FROM dosis_programada WHERE id = ?', [dosisId]);
  if (!fila) return null;
  await exigir(db, usuarioId, fila.paciente_id, 'ver');
  return db.primero<DosisDetalle & { pacienteId: string }>(`${SQL_DOSIS} AND d.id = ?`, [fila.paciente_id, dosisId]);
}

export async function registrarToma(
  db: Db, usuarioId: string, dosisId: string, estado: EstadoToma, motivo: string | null = null,
) {
  const dosis = await db.primero<{ paciente_id: string }>('SELECT paciente_id FROM dosis_programada WHERE id = ?', [dosisId]);
  if (!dosis) throw new Error('Dosis no encontrada');
  const paciente = await exigir(db, usuarioId, dosis.paciente_id, 'registrar');
  const id = nuevoId();
  await db.transaccion(async () => {
    await asegurarEnCola(db, usuarioId, 'dosis_programada', dosisId);
    await registrarFila(db, usuarioId, 'registro_toma', {
      id,
      paciente_id: dosis.paciente_id,
      dosis_programada_id: dosisId,
      estado_toma_codigo: estado,
      hora_real: estado === 'no_tomada' ? null : localAhora(),
      motivo_omision_codigo: estado === 'no_tomada' ? motivo : null,
      registrado_por: usuarioId, // provisional: al subir lo calcula la base
      fuente: fuenteDeRegistro(usuarioId, paciente),
    });
    await bitacora(db, usuarioId, dosis.paciente_id, 'crear', 'registro_toma', id);
  });
  return id;
}

/** Deshacer = marcar como eliminado el último registro. Nunca se borra físicamente. */
export async function deshacerRegistro(db: Db, usuarioId: string, dosisId: string) {
  const dosis = await db.primero<{ paciente_id: string }>('SELECT paciente_id FROM dosis_programada WHERE id = ?', [dosisId]);
  if (!dosis) return;
  await exigir(db, usuarioId, dosis.paciente_id, 'registrar');
  const ultimo = await db.primero<{ id: string }>(
    `SELECT id FROM registro_toma WHERE dosis_programada_id = ? AND eliminado_en IS NULL
      ORDER BY creado_en DESC, rowid DESC LIMIT 1`,
    [dosisId],
  );
  if (!ultimo) return;
  await db.transaccion(async () => {
    await cambiarFila(db, usuarioId, 'registro_toma', ultimo.id, { eliminado_en: new Date() });
    await bitacora(db, usuarioId, dosis.paciente_id, 'deshacer', 'registro_toma', ultimo.id);
  });
}

export async function motivosOmision(db: Db) {
  return db.todos<{ codigo: string; etiqueta: string }>('SELECT codigo, etiqueta FROM motivo_omision WHERE activo = 1 ORDER BY orden');
}
