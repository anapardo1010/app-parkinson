import { DosisConEstado, EstadoToma } from '@/features/adherencia/calculo';
import { fuenteDeRegistro } from '@/features/permisos/permisos';
import { fechaISO, sumarDias } from '@/lib/fechas';
import { nuevoId } from '@/lib/id';
import type { Db } from '../db/tipos';
import { insertar } from '../semilla';
import { bitacora, exigir } from './permisos';
import { AHORA_SQL, localAhora } from './utilidades';

/* ============ Dosis y adherencia ============ */

/** Crea las dosis programadas de los próximos días a partir de los horarios activos. */
export async function asegurarDosis(db: Db, pacienteId: string, desde: Date, dias: number) {
  const horarios = await db.todos<{ id: string; hora: string; dias_semana: string; fecha_inicio: string; fecha_fin: string | null }>(
    `SELECT h.id, h.hora, h.dias_semana, p.fecha_inicio, p.fecha_fin
       FROM horario_toma h JOIN prescripcion p ON p.id = h.prescripcion_id
      WHERE h.paciente_id = ? AND h.eliminado_en IS NULL AND p.eliminado_en IS NULL`,
    [pacienteId],
  );
  for (let i = 0; i < dias; i++) {
    const dia = sumarDias(desde, i);
    const fecha = fechaISO(dia);
    for (const h of horarios) {
      if (!h.dias_semana.includes(String(dia.getDay()))) continue;
      const programada = `${fecha}T${h.hora}`;
      // fecha_inicio puede traer hora: un tratamiento agregado a las 10:30 no genera la dosis de las 8:00 de ese día.
      if (programada < h.fecha_inicio || (h.fecha_fin && h.fecha_fin < fecha)) continue;
      await insertar(db, 'dosis_programada', {
        id: `dos-${h.id}-${fecha}`, paciente_id: pacienteId, horario_toma_id: h.id, fecha_hora_programada: programada,
      });
    }
  }
}

export type DosisDetalle = DosisConEstado & {
  medicamento: string;
  presentacion: string | null;
  cantidad: number;
  unidad: string;
  registradoPor: string | null;
  fuente: 'paciente' | 'observado' | null;
};

const SQL_DOSIS = `
  SELECT d.id, d.fecha_hora_programada AS programada,
         m.nombre_generico AS medicamento, m.presentacion, p.dosis_cantidad AS cantidad, p.unidad_codigo AS unidad,
         r.estado_toma_codigo AS estado, r.hora_real AS horaReal, r.motivo_omision_codigo AS motivo,
         u.nombre AS registradoPor, r.fuente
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
  await insertar(db, 'registro_toma', {
    id,
    paciente_id: dosis.paciente_id,
    dosis_programada_id: dosisId,
    estado_toma_codigo: estado,
    hora_real: estado === 'no_tomada' ? null : localAhora(),
    motivo_omision_codigo: estado === 'no_tomada' ? motivo : null,
    registrado_por: usuarioId, // en producción lo pone el servidor, no la app
    fuente: fuenteDeRegistro(usuarioId, paciente),
  });
  await bitacora(db, usuarioId, dosis.paciente_id, 'crear', 'registro_toma', id);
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
  await db.correr(`UPDATE registro_toma SET eliminado_en = ${AHORA_SQL} WHERE id = ?`, [ultimo.id]);
  await bitacora(db, usuarioId, dosis.paciente_id, 'deshacer', 'registro_toma', ultimo.id);
}

export async function motivosOmision(db: Db) {
  return db.todos<{ codigo: string; etiqueta: string }>('SELECT codigo, etiqueta FROM motivo_omision WHERE activo = 1 ORDER BY orden');
}
