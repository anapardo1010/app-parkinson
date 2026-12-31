import { Permiso } from '@/features/permisos/permisos';
import type { Db } from '../db/tipos';

/* ============ Sesión: a quién ve la persona que entró ============ */

export type AccesoPaciente = {
  pacienteId: string;
  nombre: string;
  rol: 'paciente' | 'acompanante';
  permiso: Permiso | 'propio';
  parentesco: string | null;
  puedeRegistrar: boolean;
  puedeAdministrar: boolean;
};

export type ContextoUsuario = { usuarioId: string; nombre: string; pacientes: AccesoPaciente[] };

export async function contextoDeUsuario(db: Db, usuarioId: string): Promise<ContextoUsuario> {
  const u = await db.primero<{ nombre: string }>('SELECT nombre FROM usuario WHERE id = ?', [usuarioId]);
  const propios = await db.todos<{ id: string; nombre_preferido: string }>(
    'SELECT id, nombre_preferido FROM paciente WHERE usuario_id = ? AND eliminado_en IS NULL',
    [usuarioId],
  );
  const acompanados = await db.todos<{ paciente_id: string; nombre_preferido: string; permiso_codigo: Permiso; parentesco: string | null }>(
    `SELECT v.paciente_id, p.nombre_preferido, v.permiso_codigo, pa.etiqueta AS parentesco
       FROM vinculo_acompanante v
       JOIN paciente p ON p.id = v.paciente_id
       LEFT JOIN parentesco pa ON pa.codigo = v.parentesco_codigo
      WHERE v.usuario_id = ? AND v.estado_vinculo = 'activo' AND v.eliminado_en IS NULL`,
    [usuarioId],
  );
  return {
    usuarioId,
    nombre: u?.nombre ?? '',
    pacientes: [
      ...propios.map<AccesoPaciente>((p) => ({
        pacienteId: p.id, nombre: p.nombre_preferido, rol: 'paciente', permiso: 'propio', parentesco: null,
        puedeRegistrar: true, puedeAdministrar: true,
      })),
      ...acompanados.map<AccesoPaciente>((a) => ({
        pacienteId: a.paciente_id, nombre: a.nombre_preferido, rol: 'acompanante', permiso: a.permiso_codigo,
        parentesco: a.parentesco, puedeRegistrar: a.permiso_codigo === 'ver_registrar', puedeAdministrar: false,
      })),
    ],
  };
}
