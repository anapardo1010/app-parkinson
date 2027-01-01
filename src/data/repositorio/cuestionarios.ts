import { puntajeSimple } from '@/features/cuestionarios/definicion';
import { AccesoDenegado, fuenteDeRegistro } from '@/features/permisos/permisos';
import { nuevoId } from '@/lib/id';
import type { Db } from '../db/tipos';
import { registrarFila } from './cola';
import { bitacora, exigir } from './permisos';
import { localAhora } from './utilidades';

/* ============ Cuestionarios ============ */

export type PreguntaBD = {
  id: string; orden: number; texto: string; tipo: 'escala' | 'opcion' | 'numero' | 'texto';
  minimo: number | null; maximo: number | null; etiqueta_minimo: string | null; etiqueta_maximo: string | null;
  opciones: { id: string; etiqueta: string; valor: number | null }[];
};
export type InstrumentoBD = { id: string; codigo: string; nombre: string; version: number; provisional: number; quien_responde: string | null; preguntas: PreguntaBD[] };

export async function instrumentoActivo(db: Db, codigo: string): Promise<InstrumentoBD | null> {
  const inst = await db.primero<Omit<InstrumentoBD, 'preguntas'>>(
    `SELECT id, codigo, nombre, version, provisional, quien_responde FROM instrumento
      WHERE codigo = ? AND activo = 1 AND eliminado_en IS NULL ORDER BY version DESC LIMIT 1`,
    [codigo],
  );
  if (!inst) return null;
  const preguntas = await db.todos<Omit<PreguntaBD, 'opciones'>>(
    `SELECT id, orden, texto, tipo_respuesta_codigo AS tipo, minimo, maximo, etiqueta_minimo, etiqueta_maximo
       FROM pregunta WHERE instrumento_id = ? AND eliminado_en IS NULL ORDER BY orden`,
    [inst.id],
  );
  const opciones = await db.todos<{ id: string; pregunta_id: string; etiqueta: string; valor: number | null }>(
    `SELECT o.id, o.pregunta_id, o.etiqueta, o.valor FROM opcion_respuesta o
       JOIN pregunta p ON p.id = o.pregunta_id WHERE p.instrumento_id = ? AND o.eliminado_en IS NULL ORDER BY o.orden`,
    [inst.id],
  );
  return { ...inst, preguntas: preguntas.map((p) => ({ ...p, opciones: opciones.filter((o) => o.pregunta_id === p.id) })) };
}

export type RespuestaNueva = { preguntaId: string; opcionId?: string | null; valor?: number | null; texto?: string | null };

export async function guardarAplicacion(
  db: Db, usuarioId: string, pacienteId: string, instrumentoId: string, respuestas: RespuestaNueva[],
) {
  const paciente = await exigir(db, usuarioId, pacienteId, 'registrar');
  const fuente = fuenteDeRegistro(usuarioId, paciente);
  const inst = await db.primero<{ quien_responde: string | null }>('SELECT quien_responde FROM instrumento WHERE id = ?', [instrumentoId]);
  // Un autoinforme solo lo contesta la persona con Parkinson. La nube aplica la misma regla.
  if (inst?.quien_responde === 'paciente' && fuente !== 'paciente') throw new AccesoDenegado('contestar este cuestionario por otra persona');
  const aplicacionId = nuevoId();
  await db.transaccion(async () => {
    await registrarFila(db, usuarioId, 'aplicacion', {
      id: aplicacionId, instrumento_id: instrumentoId, paciente_id: pacienteId, registrado_por: usuarioId,
      fuente, completado_en: localAhora(),
      puntaje: puntajeSimple(respuestas.map((r) => r.valor ?? null)),
    });
    for (const r of respuestas) {
      await registrarFila(db, usuarioId, 'respuesta', {
        id: nuevoId(), paciente_id: pacienteId, aplicacion_id: aplicacionId, pregunta_id: r.preguntaId,
        opcion_id: r.opcionId ?? null, valor_numerico: r.valor ?? null, valor_texto: r.texto ?? null,
      });
    }
    // Lo que iba a medias (enCurso.ts) ya quedó en `respuesta`.
    await db.correr(
      `UPDATE cuestionario_en_curso SET indice = 0, respuestas = NULL, empezado_en = NULL, pospuesto_hasta = NULL
        WHERE usuario_id = ? AND paciente_id = ? AND instrumento_id = ?`,
      [usuarioId, pacienteId, instrumentoId],
    );
    await bitacora(db, usuarioId, pacienteId, 'crear', 'aplicacion', aplicacionId);
  });
  return aplicacionId;
}

/** Última aplicación de un instrumento en una fecha, separada por fuente (paciente u observado). */
export async function aplicacionDelDia(
  db: Db, usuarioId: string, pacienteId: string, codigo: string, fecha: string, fuente: 'paciente' | 'observado',
) {
  await exigir(db, usuarioId, pacienteId, 'ver');
  return db.primero<{ id: string; puntaje: number | null; completado_en: string }>(
    `SELECT a.id, a.puntaje, a.completado_en FROM aplicacion a JOIN instrumento i ON i.id = a.instrumento_id
      WHERE a.paciente_id = ? AND i.codigo = ? AND a.fuente = ? AND a.eliminado_en IS NULL AND substr(a.completado_en, 1, 10) = ?
      ORDER BY a.completado_en DESC, a.rowid DESC LIMIT 1`,
    [pacienteId, codigo, fuente, fecha],
  );
}

export async function ultimaAplicacion(db: Db, usuarioId: string, pacienteId: string, codigo: string) {
  await exigir(db, usuarioId, pacienteId, 'ver');
  return db.primero<{ id: string; puntaje: number | null; completado_en: string; fuente: string }>(
    `SELECT a.id, a.puntaje, a.completado_en, a.fuente FROM aplicacion a JOIN instrumento i ON i.id = a.instrumento_id
      WHERE a.paciente_id = ? AND i.codigo = ? AND a.eliminado_en IS NULL ORDER BY a.completado_en DESC LIMIT 1`,
    [pacienteId, codigo],
  );
}

/** Serie diaria del ánimo reportado por el propio paciente (el observado se analiza aparte). */
export async function serieAnimo(db: Db, usuarioId: string, pacienteId: string, desde: string, hasta: string) {
  await exigir(db, usuarioId, pacienteId, 'ver');
  return db.todos<{ fecha: string; valor: number }>(
    `SELECT substr(a.completado_en, 1, 10) AS fecha, AVG(a.puntaje) AS valor
       FROM aplicacion a JOIN instrumento i ON i.id = a.instrumento_id
      WHERE a.paciente_id = ? AND i.codigo = 'animo-diario' AND a.fuente = 'paciente' AND a.eliminado_en IS NULL
        AND a.completado_en >= ? AND a.completado_en < ?
      GROUP BY fecha ORDER BY fecha`,
    [pacienteId, desde, hasta],
  );
}
