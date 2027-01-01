import { INSTRUMENTOS } from '@/features/cuestionarios/definicion';
import { esElPaciente } from '@/features/permisos/permisos';
import { aFecha, fechaISO, sumarDias } from '@/lib/fechas';
import type { Db } from '../db/tipos';
import type { RespuestaNueva } from './cuestionarios';
import { exigir } from './permisos';
import { localAhora } from './utilidades';

/* ============ Cuestionarios a medias y cuándo tocan (spec 002). Solo en el celular ============ */

/** Las preguntas son sobre la última semana o las últimas cuatro: lo contestado hace más días ya no se junta con lo de hoy. */
const DIAS_A_MEDIAS = 7;
/** El día del registro es el día 1: la primera vez sale en el día 3. */
const DIAS_PRIMERA_VEZ = 2;

export type EnCurso = { indice: number; respuestas: RespuestaNueva[] };

const diasDespues = (fecha: string, dias: number) => fechaISO(sumarDias(aFecha(fecha.slice(0, 10)), dias));

async function leer(db: Db, usuarioId: string, pacienteId: string, instrumentoId: string, hoy: string): Promise<EnCurso | null> {
  const f = await db.primero<{ indice: number; respuestas: string | null; empezado_en: string | null }>(
    'SELECT indice, respuestas, empezado_en FROM cuestionario_en_curso WHERE usuario_id = ? AND paciente_id = ? AND instrumento_id = ?',
    [usuarioId, pacienteId, instrumentoId],
  );
  if (!f?.respuestas || !f.empezado_en || diasDespues(f.empezado_en, DIAS_A_MEDIAS) <= hoy) return null;
  return { indice: f.indice, respuestas: JSON.parse(f.respuestas) };
}

export async function leerEnCurso(db: Db, usuarioId: string, pacienteId: string, instrumentoId: string, hoy = fechaISO(new Date())) {
  await exigir(db, usuarioId, pacienteId, 'registrar');
  return leer(db, usuarioId, pacienteId, instrumentoId, hoy);
}

export async function guardarEnCurso(db: Db, usuarioId: string, pacienteId: string, instrumentoId: string, { indice, respuestas }: EnCurso) {
  await exigir(db, usuarioId, pacienteId, 'registrar');
  await db.transaccion(async () => {
    const sigue = await leer(db, usuarioId, pacienteId, instrumentoId, fechaISO(new Date()));
    await db.correr(
      `INSERT INTO cuestionario_en_curso (usuario_id, paciente_id, instrumento_id, indice, respuestas, empezado_en) VALUES (?, ?, ?, ?, ?, ?)
       ON CONFLICT(usuario_id, paciente_id, instrumento_id) DO UPDATE SET
         indice = excluded.indice, respuestas = excluded.respuestas${sigue ? '' : ', empezado_en = excluded.empezado_en'}`,
      [usuarioId, pacienteId, instrumentoId, indice, JSON.stringify(respuestas), localAhora()],
    );
  });
}

const activo = (db: Db, codigo: string) =>
  db.primero<{ id: string }>('SELECT id FROM instrumento WHERE codigo = ? AND activo = 1 AND eliminado_en IS NULL ORDER BY version DESC LIMIT 1', [codigo]);

export type CuestionarioPendiente = { codigo: string; aMedias: boolean };

/**
 * El cuestionario que toca hoy. Solo para la persona con Parkinson: a un acompañante nunca le toca.
 * Como máximo uno por día: si hoy contestó o pospuso uno, el otro espera. Las dos tarjetas dicen lo mismo, y ver otra
 * enseguida parecería que no se guardó.
 */
export async function cuestionarioPendiente(db: Db, usuarioId: string, pacienteId: string, hoy: string): Promise<CuestionarioPendiente | null> {
  const paciente = await exigir(db, usuarioId, pacienteId, 'ver');
  if (!esElPaciente(usuarioId, paciente)) return null;
  const { creado_en } = (await db.primero<{ creado_en: string }>('SELECT creado_en FROM paciente WHERE id = ?', [pacienteId]))!;
  let pendiente: CuestionarioPendiente | null = null;
  for (const { codigo, cadaDias } of INSTRUMENTOS) {
    const inst = cadaDias ? await activo(db, codigo) : null;
    if (!cadaDias || !inst) continue;
    const ultima = await db.primero<{ completado_en: string }>(
      `SELECT a.completado_en FROM aplicacion a JOIN instrumento i ON i.id = a.instrumento_id
        WHERE a.paciente_id = ? AND i.codigo = ? AND a.eliminado_en IS NULL ORDER BY a.completado_en DESC LIMIT 1`,
      [pacienteId, codigo],
    );
    if (ultima?.completado_en.startsWith(hoy)) return null;
    const curso = await db.primero<{ pospuesto_hasta: string | null }>(
      'SELECT pospuesto_hasta FROM cuestionario_en_curso WHERE usuario_id = ? AND paciente_id = ? AND instrumento_id = ?',
      [usuarioId, pacienteId, inst.id],
    );
    if (curso?.pospuesto_hasta && hoy < curso.pospuesto_hasta) return null;
    const toca = ultima ? diasDespues(ultima.completado_en, cadaDias) : diasDespues(creado_en, DIAS_PRIMERA_VEZ);
    if (!pendiente && hoy >= toca) pendiente = { codigo, aMedias: !!(await leer(db, usuarioId, pacienteId, inst.id, hoy)) };
  }
  return pendiente;
}

/** `hasta`: el día en que vuelve a salir; null la regresa (deshacer). No toca lo que ya se contestó. */
export async function posponerCuestionario(db: Db, usuarioId: string, pacienteId: string, codigo: string, hasta: string | null) {
  await exigir(db, usuarioId, pacienteId, 'registrar');
  const inst = await activo(db, codigo);
  if (!inst) return;
  await db.transaccion(() => db.correr(
    `INSERT INTO cuestionario_en_curso (usuario_id, paciente_id, instrumento_id, pospuesto_hasta) VALUES (?, ?, ?, ?)
     ON CONFLICT(usuario_id, paciente_id, instrumento_id) DO UPDATE SET pospuesto_hasta = excluded.pospuesto_hasta`,
    [usuarioId, pacienteId, inst.id, hasta],
  ));
}
