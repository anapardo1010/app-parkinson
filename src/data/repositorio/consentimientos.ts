import { nuevoId } from '@/lib/id';
import type { Db } from '../db/tipos';
import { registrarFila } from './cola';
import { exigir } from './permisos';

/* ============ Consentimientos ============ */

export type EstadoConsentimiento = { aviso: boolean | null; investigacion: boolean | null };

export async function estadoConsentimiento(db: Db, usuarioId: string): Promise<EstadoConsentimiento> {
  const ultimo = async (tipo: string) => {
    const f = await db.primero<{ otorgado: number }>(
      `SELECT otorgado FROM consentimiento WHERE usuario_id = ? AND tipo_consentimiento_codigo = ? AND eliminado_en IS NULL
        ORDER BY registrado_en DESC, rowid DESC LIMIT 1`,
      [usuarioId, tipo],
    );
    return f ? f.otorgado === 1 : null;
  };
  return { aviso: await ultimo('aviso_privacidad'), investigacion: await ultimo('investigacion') };
}

/** Se agrega un registro nuevo cada vez: el historial de consentimientos nunca se sobrescribe. */
export async function registrarConsentimiento(
  db: Db, usuarioId: string, pacienteId: string | null, tipo: 'aviso_privacidad' | 'investigacion', otorgado: boolean,
) {
  if (tipo === 'investigacion' && pacienteId) await exigir(db, usuarioId, pacienteId, 'administrar');
  const doc = await db.primero<{ id: string }>(
    'SELECT id FROM documento_legal WHERE tipo_consentimiento_codigo = ? ORDER BY vigente_desde DESC LIMIT 1',
    [tipo],
  );
  await db.transaccion(() => registrarFila(db, usuarioId, 'consentimiento', {
    id: nuevoId(), usuario_id: usuarioId, paciente_id: pacienteId, tipo_consentimiento_codigo: tipo,
    documento_legal_id: doc?.id ?? null, otorgado, registrado_en: new Date().toISOString(),
  }));
}
