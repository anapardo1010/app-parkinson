import type { InstrumentoConfig } from './definicion';

/* ============ Resultado de una escala (spec 002) ============ */

/** Puntaje total y por partes. `valores` va en el orden de las preguntas, ya con los puntos de la opción elegida. */
export function puntajePorPartes(inst: InstrumentoConfig, valores: number[]) {
  const partes: Record<string, number> = {};
  inst.preguntas.forEach((p, i) => {
    if (p.parte) partes[p.parte] = (partes[p.parte] ?? 0) + valores[i];
  });
  return { total: valores.reduce((a, b) => a + b, 0), partes };
}

export const GRACIAS = 'Gracias por contestar.';
export const SUGERENCIA = 'Algunas de sus respuestas son importantes. Le sugerimos comentarlas con su médico en su próxima consulta.';

/** Lo que lee la persona al terminar. Nunca el número ni un diagnóstico. El corte es provisional. */
export const mensajeFinal = (inst: InstrumentoConfig, puntaje: number) =>
  inst.corte && puntaje >= inst.corte.minimo ? `${GRACIAS} ${SUGERENCIA}` : GRACIAS;
