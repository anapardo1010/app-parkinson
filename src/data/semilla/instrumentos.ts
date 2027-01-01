import { idInstrumento, idOpcion, idPregunta, INSTRUMENTOS, InstrumentoConfig, opcionesDePregunta } from '@/features/cuestionarios/definicion';
import type { Db } from '../db/tipos';
import { insertar } from './utilidades';

/* ---------- Instrumentos (desde src/config/cuestionarios) ---------- */

export async function cargarInstrumento(db: Db, inst: InstrumentoConfig) {
  const id = idInstrumento(inst.codigo, inst.version);
  // Una versión nueva desactiva las anteriores; las respuestas viejas siguen ligadas a su versión.
  await db.correr('UPDATE instrumento SET activo = 0 WHERE codigo = ? AND version < ?', [inst.codigo, inst.version]);
  await insertar(db, 'instrumento', {
    id,
    codigo: inst.codigo,
    nombre: inst.nombre,
    version: inst.version,
    tipo_instrumento_codigo: inst.tipo,
    frecuencia: inst.frecuencia,
    quien_responde: inst.quienResponde,
    licencia: inst.licencia,
    provisional: inst.provisional,
    activo: true,
  });
  for (const [i, p] of inst.preguntas.entries()) {
    const preguntaId = idPregunta(id, i + 1);
    await insertar(db, 'pregunta', {
      id: preguntaId,
      instrumento_id: id,
      orden: i + 1,
      texto: p.texto,
      tipo_respuesta_codigo: p.tipoRespuesta,
      minimo: p.minimo ?? null,
      maximo: p.maximo ?? null,
      etiqueta_minimo: p.etiquetaMinimo ?? null,
      etiqueta_maximo: p.etiquetaMaximo ?? null,
      obligatoria: p.obligatoria ?? true,
    });
    for (const [j, o] of opcionesDePregunta(inst, p).entries()) {
      await insertar(db, 'opcion_respuesta', {
        id: idOpcion(preguntaId, j + 1),
        pregunta_id: preguntaId,
        orden: j + 1,
        etiqueta: o.etiqueta,
        valor: o.valor,
      });
    }
  }
}

export async function cargarInstrumentos(db: Db) {
  for (const inst of INSTRUMENTOS) await cargarInstrumento(db, inst);
}
