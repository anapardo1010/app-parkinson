import { AccesoDenegado, PacienteRef, Permiso, puedeAdministrar, puedeRegistrar, puedeVer, VinculoRef } from '@/features/permisos/permisos';
import { nuevoId } from '@/lib/id';
import type { Db } from '../db/tipos';
import { insertar } from '../semilla';

/* ============ Permisos (equivalente a puede_ver / puede_registrar) ============ */

/**
 * Cada función que toca datos de salud llama primero a `exigir`, igual que lo harán las reglas
 * por fila (Row Level Security) en Supabase. Este archivo es interno: index.ts no lo reexporta.
 */

async function cargarReglas(db: Db, pacienteId: string) {
  const p = await db.primero<{ id: string; usuario_id: string | null }>(
    'SELECT id, usuario_id FROM paciente WHERE id = ? AND eliminado_en IS NULL',
    [pacienteId],
  );
  if (!p) throw new AccesoDenegado('consultar este paciente');
  const vinculos = await db.todos<{ usuario_id: string; permiso_codigo: Permiso; estado_vinculo: VinculoRef['estado'] }>(
    'SELECT usuario_id, permiso_codigo, estado_vinculo FROM vinculo_acompanante WHERE paciente_id = ? AND eliminado_en IS NULL',
    [pacienteId],
  );
  const paciente: PacienteRef = { id: p.id, usuarioId: p.usuario_id };
  const refs: VinculoRef[] = vinculos.map((v) => ({
    pacienteId, usuarioId: v.usuario_id, permiso: v.permiso_codigo, estado: v.estado_vinculo,
  }));
  return { paciente, vinculos: refs };
}

export async function exigir(db: Db, usuarioId: string, pacienteId: string, nivel: 'ver' | 'registrar' | 'administrar') {
  const { paciente, vinculos } = await cargarReglas(db, pacienteId);
  const ok =
    nivel === 'ver' ? puedeVer(usuarioId, paciente, vinculos)
      : nivel === 'registrar' ? puedeRegistrar(usuarioId, paciente, vinculos)
        : puedeAdministrar(usuarioId, paciente);
  if (!ok) throw new AccesoDenegado(nivel === 'ver' ? 'ver estos datos' : nivel === 'registrar' ? 'registrar datos de este paciente' : 'administrar a este paciente');
  return paciente;
}

export async function bitacora(db: Db, usuarioId: string, pacienteId: string, accion: string, tabla: string, registroId: string) {
  await insertar(db, 'bitacora_acceso', {
    id: nuevoId(), usuario_id: usuarioId, paciente_id: pacienteId, accion, tabla, registro_id: registroId,
    ocurrido_en: new Date().toISOString(),
  });
}
