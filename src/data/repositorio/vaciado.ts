import type { CuentaNube } from '../nube/cuenta';
import type { Db } from '../db/tipos';
import { guardarCuentaLocal } from './cuenta';

/* ============ Vaciar el celular (spec 005c) ============ */

/**
 * Quita de **este celular** los datos de personas: al cerrar sesión, si la cuenta se bloquea o si se retira el
 * acompañamiento. No contradice "nunca borrar físicamente" (constitución §5): el registro sigue en la nube y aquí
 * solo se borra la copia. Los hijos van antes que los padres.
 */
const DE_PACIENTE = [
  'cuestionario_en_curso',
  'respuesta', 'aplicacion', 'aviso_acompanante', 'registro_estado', 'registro_toma', 'dosis_programada', 'horario_toma',
  'prescripcion', 'medicamento', 'nota_consulta', 'cita', 'consentimiento', 'invitacion', 'vinculo_acompanante', 'bitacora_acceso', 'cola_envio', 'estado_sincronizacion',
];

/** Dónde se menciona a una persona: si nadie la menciona, su nombre tampoco tiene por qué seguir aquí. */
const MENCIONES = [
  'paciente.usuario_id', 'vinculo_acompanante.usuario_id', 'prescripcion.registrado_por', 'registro_toma.registrado_por', 'cita.registrado_por', 'nota_consulta.registrado_por',
  'registro_estado.registrado_por', 'aplicacion.registrado_por', 'aviso_acompanante.usuario_id', 'consentimiento.usuario_id',
  'invitacion.usado_por', 'bitacora_acceso.usuario_id', 'reporte_contacto.usuario_id',
].map((m) => m.split('.'));

/** Sin esto, SQLite deja lo borrado legible dentro del archivo. */
const BORRAR_DE_VERDAD = 'PRAGMA secure_delete = ON';

/** El archivo -wal conserva copias de lo borrado hasta que se vacía. Si la base está ocupada, se vaciará después. */
const vaciarDiario = (db: Db) => db.ejecutar('PRAGMA wal_checkpoint(TRUNCATE)').catch(() => {});

export async function vaciarDatos(db: Db) {
  await db.transaccion(async () => {
    await db.ejecutar(BORRAR_DE_VERDAD);
    for (const t of [...DE_PACIENTE, 'reporte_contacto', 'paciente', 'usuario']) await db.correr(`DELETE FROM ${t}${t === 'medicamento' ? ' WHERE paciente_id IS NOT NULL' : ''}`); // el catálogo general se queda
  });
  await vaciarDiario(db);
}

/** Quita lo de una sola persona: ya no se le acompaña, o su cuenta se bloqueó. */
export async function vaciarPaciente(db: Db, pacienteId: string) {
  await db.transaccion(async () => {
    await db.ejecutar(BORRAR_DE_VERDAD);
    for (const t of DE_PACIENTE) await db.correr(`DELETE FROM ${t} WHERE paciente_id = ?`, [pacienteId]);
    await db.correr('DELETE FROM paciente WHERE id = ?', [pacienteId]);
    await db.correr(
      `DELETE FROM usuario WHERE auth_id IS NULL AND ${MENCIONES.map(([t, c]) => `NOT EXISTS (SELECT 1 FROM ${t} WHERE ${t}.${c} = usuario.id)`).join(' AND ')}`,
    );
  });
  await vaciarDiario(db);
}

/**
 * Deja el celular listo para esta cuenta. Si guardaba la de otra persona, primero la vacía; si es la misma (la sesión
 * venció y volvió a entrar), conserva todo, también lo que falta enviar.
 */
export async function entrarConCuenta(db: Db, cuenta: CuentaNube) {
  const otra = await db.primero('SELECT id FROM usuario WHERE auth_id IS NOT NULL AND id <> ?', [cuenta.usuario.id]);
  if (otra) await vaciarDatos(db);
  await guardarCuentaLocal(db, cuenta);
}
