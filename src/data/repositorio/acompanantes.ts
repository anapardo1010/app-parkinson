import { Permiso } from '@/features/permisos/permisos';
import { huella, nuevoId } from '@/lib/id';
import type { Db } from '../db/tipos';
import { insertar } from '../semilla';
import { cambiarFila } from './cola';
import { bitacora, exigir } from './permisos';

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
  const codigo_hash = await huella(codigo);
  await db.transaccion(() => insertar(db, 'invitacion', {
    id: nuevoId(), paciente_id: pacienteId, codigo_hash, permiso_codigo: permiso, expira_en: expira,
  }));
  return { codigo: `${codigo.slice(0, 3)} ${codigo.slice(3)}`, expira };
}

/** El permiso se revisó para este paciente: el vínculo tiene que ser suyo. */
async function exigirVinculo(db: Db, pacienteId: string, vinculoId: string) {
  const v = await db.primero('SELECT id FROM vinculo_acompanante WHERE id = ? AND paciente_id = ?', [vinculoId, pacienteId]);
  if (!v) throw new Error('Acompañante no encontrado');
}

export async function retirarAcompanante(db: Db, usuarioId: string, pacienteId: string, vinculoId: string) {
  await exigir(db, usuarioId, pacienteId, 'administrar');
  await exigirVinculo(db, pacienteId, vinculoId);
  await db.transaccion(async () => {
    await cambiarFila(db, usuarioId, 'vinculo_acompanante', vinculoId, { estado_vinculo: 'retirado', revocado_en: new Date() });
    await bitacora(db, usuarioId, pacienteId, 'retirar', 'vinculo_acompanante', vinculoId);
  });
}

/** Solo el paciente elige qué acompañantes reciben aviso cuando registra un off. */
export async function cambiarAvisoOff(db: Db, usuarioId: string, pacienteId: string, vinculoId: string, avisar: boolean) {
  await exigir(db, usuarioId, pacienteId, 'administrar');
  await exigirVinculo(db, pacienteId, vinculoId);
  await db.transaccion(async () => {
    await cambiarFila(db, usuarioId, 'vinculo_acompanante', vinculoId, { avisar_off: avisar });
    await bitacora(db, usuarioId, pacienteId, avisar ? 'activar_aviso_off' : 'quitar_aviso_off', 'vinculo_acompanante', vinculoId);
  });
}
