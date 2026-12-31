import { Permiso } from '@/features/permisos/permisos';
import { huella, nuevoId } from '@/lib/id';
import type { Db } from '../db/tipos';
import { insertar } from '../semilla';
import { bitacora, exigir } from './permisos';
import { AHORA_SQL } from './utilidades';

/* ============ Acompañantes ============ */

export type Acompanante = { id: string; nombre: string; parentesco: string | null; permiso: string; estado: string; avisarOff: number };

export async function acompanantesDe(db: Db, usuarioId: string, pacienteId: string): Promise<Acompanante[]> {
  await exigir(db, usuarioId, pacienteId, 'ver');
  return db.todos<Acompanante>(
    `SELECT v.id, u.nombre, pa.etiqueta AS parentesco, pe.etiqueta AS permiso, v.estado_vinculo AS estado, v.avisar_off AS avisarOff
       FROM vinculo_acompanante v JOIN usuario u ON u.id = v.usuario_id
       LEFT JOIN parentesco pa ON pa.codigo = v.parentesco_codigo
       JOIN permiso pe ON pe.codigo = v.permiso_codigo
      WHERE v.paciente_id = ? AND v.eliminado_en IS NULL AND v.estado_vinculo = 'activo'
      ORDER BY u.nombre`,
    [pacienteId],
  );
}

const ALFABETO = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'; // sin O/0 ni I/1

export async function crearInvitacion(db: Db, usuarioId: string, pacienteId: string, permiso: Permiso) {
  await exigir(db, usuarioId, pacienteId, 'administrar');
  const codigo = Array.from({ length: 6 }, () => ALFABETO[Math.floor(Math.random() * ALFABETO.length)]).join('');
  const expira = new Date(Date.now() + 48 * 3600 * 1000).toISOString();
  await insertar(db, 'invitacion', {
    id: nuevoId(), paciente_id: pacienteId, codigo_hash: await huella(codigo), permiso_codigo: permiso, expira_en: expira,
  });
  return { codigo: `${codigo.slice(0, 3)} ${codigo.slice(3)}`, expira };
}

export async function retirarAcompanante(db: Db, usuarioId: string, pacienteId: string, vinculoId: string) {
  await exigir(db, usuarioId, pacienteId, 'administrar');
  await db.correr(
    `UPDATE vinculo_acompanante SET estado_vinculo = 'retirado', revocado_en = ${AHORA_SQL}, actualizado_en = ${AHORA_SQL}
      WHERE id = ? AND paciente_id = ?`,
    [vinculoId, pacienteId],
  );
  await bitacora(db, usuarioId, pacienteId, 'retirar', 'vinculo_acompanante', vinculoId);
}

/** Solo el paciente elige qué acompañantes reciben aviso cuando registra un off. */
export async function cambiarAvisoOff(db: Db, usuarioId: string, pacienteId: string, vinculoId: string, avisar: boolean) {
  await exigir(db, usuarioId, pacienteId, 'administrar');
  await db.correr(
    `UPDATE vinculo_acompanante SET avisar_off = ?, actualizado_en = ${AHORA_SQL} WHERE id = ? AND paciente_id = ?`,
    [avisar ? 1 : 0, vinculoId, pacienteId],
  );
  await bitacora(db, usuarioId, pacienteId, avisar ? 'activar_aviso_off' : 'quitar_aviso_off', 'vinculo_acompanante', vinculoId);
}
