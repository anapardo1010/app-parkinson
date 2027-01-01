import { aISOConZona, momentoLocal } from '@/lib/fechas';
import { idDosis } from '@/lib/id';
import type { Db, Valor } from '../db/tipos';
import { exigir } from './permisos';

/* ============ Cola de envío (spec 005c) ============ */

/**
 * Lo que escribe el repositorio pasa por aquí: guarda la fila y la anota para subirla. Va **dentro de la transacción**
 * de quien llama, así nunca queda un dato sin anotar ni un renglón sin dato. Las pantallas no saben que existe la cola.
 *
 * Un valor `Date` es una marca del sistema: en el celular se guarda en hora local y a la nube viaja con zona.
 */
type Campo = Valor | boolean | Date;
type Campos = Record<string, Campo>;

const paraElCelular = (v: Campo): Valor => (v instanceof Date ? momentoLocal(v) : typeof v === 'boolean' ? (v ? 1 : 0) : v);

const oyentes = new Set<() => void>();
/** Avisa que hay algo nuevo por subir. Devuelve cómo dejar de escuchar. */
export function escucharCola(alAnotar: () => void) {
  oyentes.add(alAnotar);
  return () => {
    oyentes.delete(alAnotar);
  };
}

async function anotar(
  db: Db, usuarioId: string, tabla: string, registroId: string, operacion: 'insertar' | 'actualizar', pacienteId: string | null, carga: object,
) {
  await db.correr(
    `INSERT INTO cola_envio (usuario_id, paciente_id, tabla, registro_id, operacion, carga, creado_en) VALUES (?, ?, ?, ?, ?, ?, ?)`,
    [usuarioId, pacienteId, tabla, registroId, operacion, JSON.stringify(carga), new Date().toISOString()],
  );
  oyentes.forEach((avisar) => avisar());
}

export async function registrarFila(db: Db, usuarioId: string, tabla: string, fila: Campos & { id: string }) {
  const completa: Campos = { ...fila, creado_en: new Date() };
  const columnas = Object.keys(completa);
  await db.correr(
    `INSERT INTO ${tabla} (${columnas.join(', ')}) VALUES (${columnas.map(() => '?').join(', ')})`,
    columnas.map((c) => paraElCelular(completa[c])),
  );
  await anotar(db, usuarioId, tabla, fila.id, 'insertar', (fila.paciente_id as string | null) ?? null, completa);
}

export async function cambiarFila(db: Db, usuarioId: string, tabla: string, id: string, cambios: Campos) {
  const columnas = Object.keys(cambios);
  await db.correr(
    `UPDATE ${tabla} SET ${columnas.map((c) => `${c} = ?`).join(', ')}, actualizado_en = ? WHERE id = ?`,
    [...columnas.map((c) => paraElCelular(cambios[c])), momentoLocal(new Date()), id],
  );
  // Con * porque un reporte del directorio no es de ningún paciente.
  const fila = await db.primero<{ paciente_id?: string }>(`SELECT * FROM ${tabla} WHERE id = ?`, [id]);
  await anotar(db, usuarioId, tabla, id, 'actualizar', fila?.paciente_id ?? null, cambios);
}

const MARCAS = ['creado_en', 'eliminado_en'];

/** Anota una fila que ya estaba en el celular, si no está ya en la cola. Reenviarla no duplica (mismo id). */
export async function asegurarEnCola(db: Db, usuarioId: string, tabla: string, id: string) {
  const ya = await db.primero("SELECT id FROM cola_envio WHERE tabla = ? AND registro_id = ? AND operacion = 'insertar' AND fallido_en IS NULL", [tabla, id]);
  if (ya) return;
  const fila = await db.primero<Record<string, Valor>>(`SELECT * FROM ${tabla} WHERE id = ?`, [id]);
  if (!fila) return;
  const { actualizado_en: _, ...carga } = fila;
  for (const c of MARCAS) if (carga[c]) carga[c] = aISOConZona(carga[c] as string);
  await anotar(db, usuarioId, tabla, id, 'insertar', fila.paciente_id as string | null, carga);
}

/** Cambia el id de una dosis en el celular: sus registros y lo que falta subir la siguen. Dentro de una transacción. */
export async function cambiarIdDosis(db: Db, anterior: string, nuevo: string) {
  await db.ejecutar('PRAGMA defer_foreign_keys = ON');
  await db.correr('UPDATE registro_toma SET dosis_programada_id = ? WHERE dosis_programada_id = ?', [nuevo, anterior]);
  await db.correr('UPDATE dosis_programada SET id = ? WHERE id = ?', [nuevo, anterior]);
  await db.correr("UPDATE cola_envio SET registro_id = ? WHERE tabla = 'dosis_programada' AND registro_id = ?", [nuevo, anterior]);
  await db.correr(
    "UPDATE cola_envio SET carga = replace(carga, ?, ?) WHERE tabla IN ('dosis_programada', 'registro_toma') AND enviado_en IS NULL",
    [anterior, nuevo],
  );
  // Ya todo apunta al id nuevo: las filas que sigan se revisan una por una, no al final.
  await db.ejecutar('PRAGMA defer_foreign_keys = OFF');
}

/** Paso de la versión 6 a la 7: anota lo registrado antes de que existiera la cola, a nombre de quien lo registró. */
export async function anotarLoAnterior(db: Db) {
  const dosis = await db.todos<{ id: string; horario_toma_id: string; fecha_hora_programada: string }>(
    "SELECT id, horario_toma_id, fecha_hora_programada FROM dosis_programada WHERE id LIKE 'dos-%'",
  );
  for (const d of dosis) await cambiarIdDosis(db, d.id, idDosis(d.horario_toma_id, d.fecha_hora_programada));

  const pasos: [tabla: string, sql: string][] = [
    ['prescripcion', 'SELECT id, registrado_por AS quien FROM prescripcion'],
    ['horario_toma', 'SELECT h.id, p.registrado_por AS quien FROM horario_toma h JOIN prescripcion p ON p.id = h.prescripcion_id'],
    // Primero a nombre de quien registró la toma: su celular tiene que subir la dosis antes que el registro.
    ['dosis_programada', 'SELECT dosis_programada_id AS id, registrado_por AS quien FROM registro_toma'],
    ['dosis_programada', `SELECT d.id, p.registrado_por AS quien FROM dosis_programada d
       JOIN horario_toma h ON h.id = d.horario_toma_id JOIN prescripcion p ON p.id = h.prescripcion_id`],
    ['registro_toma', 'SELECT id, registrado_por AS quien FROM registro_toma'],
    ['cita', 'SELECT id, registrado_por AS quien FROM cita'],
    ['registro_estado', 'SELECT id, registrado_por AS quien FROM registro_estado'],
    ['aplicacion', 'SELECT id, registrado_por AS quien FROM aplicacion'],
    ['respuesta', 'SELECT r.id, a.registrado_por AS quien FROM respuesta r JOIN aplicacion a ON a.id = r.aplicacion_id'],
  ];
  for (const [tabla, sql] of pasos) {
    const filas = await db.todos<{ id: string; quien: string | null }>(`${sql} ORDER BY 1`);
    for (const f of filas) if (f.quien) await asegurarEnCola(db, f.quien, tabla, f.id);
  }
}

/* ============ Lo que se le cuenta a la persona ============ */

export type ResumenCola = {
  /** Registros que todavía no llegan a la nube. */
  pendientes: number;
  /** Registros que la nube no aceptó. */
  fallidos: number;
  /** Cuándo se registró el pendiente más viejo (ISO con zona). */
  masAntiguo: string | null;
  /** Última vez que todo quedó al día (ISO con zona). */
  ultima: string | null;
};

/** Viajan en la cola, pero para la persona son parte de otro registro o los genera la app. */
const NO_SE_CUENTAN = "('medicamento', 'dosis_programada', 'horario_toma', 'respuesta', 'aviso_acompanante')";

export async function resumenCola(db: Db): Promise<ResumenCola> {
  const contar = (filtro: string) => db.primero<{ n: number; masAntiguo: string | null }>(
    `SELECT COUNT(DISTINCT tabla || registro_id) AS n, MIN(creado_en) AS masAntiguo FROM cola_envio
      WHERE enviado_en IS NULL AND descartado_en IS NULL AND tabla NOT IN ${NO_SE_CUENTAN} AND ${filtro}`,
  );
  const pendientes = await contar('fallido_en IS NULL');
  const fallidos = await contar('fallido_en IS NOT NULL');
  // Si solo se rechazó una parte (una hora, una respuesta), cuenta como un registro: no todo está guardado.
  const partes = await db.primero('SELECT id FROM cola_envio WHERE fallido_en IS NOT NULL AND enviado_en IS NULL AND descartado_en IS NULL LIMIT 1');
  const ultima = await db.primero<{ completa_en: string | null }>("SELECT completa_en FROM estado_sincronizacion WHERE tabla = '*'");
  return { pendientes: pendientes?.n ?? 0, fallidos: fallidos?.n || (partes ? 1 : 0), masAntiguo: pendientes?.masAntiguo ?? null, ultima: ultima?.completa_en ?? null };
}

/** Vuelve a poner en la cola lo que la nube no aceptó, por si ya tiene permiso. */
export async function reintentarFallidos(db: Db) {
  await db.transaccion(() => db.correr('UPDATE cola_envio SET fallido_en = NULL, intentos = 0 WHERE fallido_en IS NOT NULL AND descartado_en IS NULL'));
}

/** Lo que solo tiene sentido junto con su registro: si se quita el registro, se quita con él. */
const DEPENDEN: Record<string, [tabla: string, columna: string][]> = {
  medicamento: [['prescripcion', 'medicamento_id']],
  prescripcion: [['horario_toma', 'prescripcion_id']],
  horario_toma: [['dosis_programada', 'horario_toma_id']],
  dosis_programada: [['registro_toma', 'dosis_programada_id']],
  registro_estado: [['aviso_acompanante', 'registro_estado_id']],
  aplicacion: [['respuesta', 'aplicacion_id']],
};

/**
 * Quita de este celular lo que la nube no aceptó de esta cuenta (la pantalla confirma antes). Es un descarte, no un
 * borrado: el registro queda con `eliminado_en` y su renglón con `descartado_en`; no se muestra ni se reintenta.
 * Devuelve los pacientes cuyos horarios cambiaron, para poner al día sus recordatorios.
 */
export async function quitarRechazados(db: Db, usuarioId: string): Promise<{ horariosDe: string[] }> {
  const horariosDe = new Set<string>();
  await db.transaccion(async () => {
    const rechazados = await db.todos<{ id: number; tabla: string; registro_id: string; operacion: string; paciente_id: string | null }>(
      `SELECT id, tabla, registro_id, operacion, paciente_id FROM cola_envio
        WHERE usuario_id = ? AND fallido_en IS NOT NULL AND enviado_en IS NULL AND descartado_en IS NULL ORDER BY id`,
      [usuarioId],
    );
    for (const p of new Set(rechazados.map((r) => r.paciente_id))) if (p) await exigir(db, usuarioId, p, 'ver');
    const ahora = new Date();

    const quitar = async (tabla: string, id: string) => {
      await db.correr(`UPDATE ${tabla} SET eliminado_en = COALESCE(eliminado_en, ?), actualizado_en = ? WHERE id = ?`, [momentoLocal(ahora), momentoLocal(ahora), id]);
      // También lo que aún esperaba turno: sin su registro, la nube lo rechazaría.
      await db.correr(
        `UPDATE cola_envio SET descartado_en = ?, fallido_en = COALESCE(fallido_en, ?)
          WHERE tabla = ? AND registro_id = ? AND enviado_en IS NULL AND descartado_en IS NULL`,
        [ahora.toISOString(), ahora.toISOString(), tabla, id],
      );
      for (const [hija, columna] of DEPENDEN[tabla] ?? []) {
        for (const h of await db.todos<{ id: string }>(`SELECT id FROM ${hija} WHERE ${columna} = ?`, [id])) await quitar(hija, h.id);
      }
    };

    for (const r of rechazados) {
      // Un cambio rechazado: el registro sí está en la nube y la bajada ya devolvió su valor. Una dosis la genera la
      // app a partir de su horario: nadie la registró y sigue haciendo falta en pantalla. Solo se descarta el envío.
      if (r.operacion === 'insertar' && r.tabla !== 'dosis_programada') await quitar(r.tabla, r.registro_id);
      else await db.correr('UPDATE cola_envio SET descartado_en = ? WHERE id = ? AND descartado_en IS NULL', [ahora.toISOString(), r.id]);
      if (r.operacion === 'insertar' && r.paciente_id && ['medicamento', 'prescripcion', 'horario_toma'].includes(r.tabla)) horariosDe.add(r.paciente_id);
    }
  });
  return { horariosDe: [...horariosDe] };
}
