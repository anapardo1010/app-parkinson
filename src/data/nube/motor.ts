import type { Resultado } from './sincronizar';

/* ============ Cuándo se sincroniza (spec 005c) ============ */

const TRAS_REGISTRAR_MS = 3_000;
const CADA_MS = 5 * 60_000;
const PRIMERA_ESPERA_MS = 5_000;

export type Motor = {
  /** Sincroniza ya. Si hay una vuelta en curso, espera a que termine y da otra (una sola, aunque se pida varias veces). */
  ahora(): Promise<Resultado>;
  /** Hay algo nuevo por subir: sincroniza en unos segundos, para juntar varios registros seguidos. */
  pronto(): void;
  /** La app se fue al fondo. Se reanuda con `ahora`. */
  pausar(): void;
  /** La persona cerró sesión: no vuelve a sincronizar. */
  detener(): void;
};

export function crearMotor({ ejecutar }: { ejecutar: () => Promise<Resultado> }): Motor {
  let enCurso: Promise<Resultado> | null = null;
  let siguiente: Promise<Resultado> | null = null;
  let reloj: { id: ReturnType<typeof setTimeout>; cuando: number } | null = null;
  let fallas = 0;
  let detenido = false;
  let pausado = false;

  const quitarReloj = () => {
    if (reloj) clearTimeout(reloj.id);
    reloj = null;
  };
  const programar = (ms: number) => {
    if (detenido || pausado) return;
    const cuando = Date.now() + ms;
    if (reloj && reloj.cuando <= cuando) return; // ya hay una antes
    quitarReloj();
    reloj = { cuando, id: setTimeout(() => { reloj = null; void ahora(); }, ms) };
  };

  const correr = (): Promise<Resultado> => {
    if (detenido) return Promise.resolve({ estado: 'cancelada', huboCambios: false, retirados: [], horariosDe: [] });
    quitarReloj();
    enCurso = ejecutar()
      .catch((): Resultado => ({ estado: 'temporal', huboCambios: false, retirados: [], horariosDe: [] }))
      .then((r) => {
        enCurso = null;
        const reintentar = r.estado === 'sin_internet' || r.estado === 'temporal';
        fallas = reintentar ? fallas + 1 : 0;
        programar(reintentar ? Math.min(PRIMERA_ESPERA_MS * 2 ** (fallas - 1), CADA_MS) : CADA_MS);
        return r;
      });
    return enCurso;
  };

  const ahora = (): Promise<Resultado> => {
    pausado = false;
    if (!enCurso) return correr();
    siguiente ??= enCurso.then(() => {
      siguiente = null;
      return correr();
    });
    return siguiente;
  };

  return {
    ahora,
    pronto: () => programar(TRAS_REGISTRAR_MS),
    pausar: () => { pausado = true; quitarReloj(); },
    detener: () => { detenido = true; quitarReloj(); },
  };
}
