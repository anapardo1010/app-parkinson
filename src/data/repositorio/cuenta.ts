import type { CuentaNube } from '../nube/cuenta';
import type { Db } from '../db/tipos';
import { limpiarTelefono } from '@/features/off/telefono';
import { insertar } from '../semilla';
import { cambiarFila } from './cola';
import { AHORA_SQL } from './utilidades';

/* ============ Copia local de la cuenta (spec 005b) ============ */

/**
 * Prepara la base del celular para esta cuenta: su usuario (id = id de Supabase Auth), su paciente,
 * a quién acompaña y sus consentimientos. Se puede repetir. Bajar el historial es del spec 005c.
 */
export async function guardarCuentaLocal(db: Db, cuenta: CuentaNube) {
  await db.transaccion(async () => {
    const u = cuenta.usuario;
    await db.correr(
      `INSERT INTO usuario (id, auth_id, nombre, correo) VALUES (?, ?, ?, ?)
       ON CONFLICT(id) DO UPDATE SET nombre = excluded.nombre, correo = excluded.correo, actualizado_en = ${AHORA_SQL}`,
      [u.id, u.id, u.nombre, u.correo],
    );
    const paciente = async (id: string, usuarioId: string | null, nombre: string) =>
      db.correr(
        `INSERT INTO paciente (id, usuario_id, nombre_preferido) VALUES (?, ?, ?)
         ON CONFLICT(id) DO UPDATE SET nombre_preferido = excluded.nombre_preferido,
           usuario_id = COALESCE(excluded.usuario_id, paciente.usuario_id), actualizado_en = ${AHORA_SQL}`,
        [id, usuarioId, nombre],
      );
    if (cuenta.pacientePropio) await paciente(cuenta.pacientePropio.id, u.id, cuenta.pacientePropio.nombre_preferido);
    for (const v of cuenta.vinculos) {
      if (v.estado_vinculo !== 'activo') {
        // Retirado en la nube: el acompañante deja de ver a la persona (vaciar sus datos es del 005c).
        await db.correr(
          `UPDATE vinculo_acompanante SET estado_vinculo = 'retirado', actualizado_en = ${AHORA_SQL} WHERE id = ?`,
          [v.id],
        );
        continue;
      }
      // En el celular del acompañante no existe la cuenta de la persona: su paciente queda sin usuario_id.
      await paciente(v.paciente_id, null, v.nombre_preferido);
      await db.correr(
        `INSERT INTO vinculo_acompanante (id, paciente_id, usuario_id, parentesco_codigo, permiso_codigo, estado_vinculo)
         VALUES (?, ?, ?, ?, ?, ?)
         ON CONFLICT(id) DO UPDATE SET permiso_codigo = excluded.permiso_codigo,
           -- Lo que se retiró en este celular no lo devuelve la copia de la nube.
           estado_vinculo = CASE WHEN vinculo_acompanante.estado_vinculo = 'retirado' THEN 'retirado' ELSE excluded.estado_vinculo END,
           parentesco_codigo = excluded.parentesco_codigo, actualizado_en = ${AHORA_SQL}`,
        [v.id, v.paciente_id, u.id, v.parentesco_codigo, v.permiso_codigo, v.estado_vinculo],
      );
    }
    // El historial de consentimientos solo se agrega: mismo id, nunca se sobrescribe.
    for (const c of cuenta.consentimientos) {
      await insertar(db, 'consentimiento', {
        id: c.id, usuario_id: u.id, paciente_id: c.paciente_id, tipo_consentimiento_codigo: c.tipo_consentimiento_codigo,
        documento_legal_id: c.documento_legal_id, otorgado: c.otorgado, registrado_en: c.registrado_en,
      });
    }
  });
}

/* ============ Teléfono para los avisos (spec 015) ============ */

/** La persona escribe su teléfono (opcional) para que quien la acompaña pueda llamarle desde un aviso. */
export async function guardarTelefono(db: Db, usuarioId: string, texto: string) {
  const telefono = limpiarTelefono(texto);
  await db.transaccion(() => cambiarFila(db, usuarioId, 'usuario', usuarioId, { telefono }));
}

export async function telefonoPropio(db: Db, usuarioId: string): Promise<string | null> {
  return (await db.primero<{ telefono: string | null }>('SELECT telefono FROM usuario WHERE id = ?', [usuarioId]))?.telefono ?? null;
}
