import { Azar, crearAzar } from './azar';

/**
 * Sonidos tranquilos generados en el celular (spec 010). No hay archivos de audio en la app:
 * se calcula un WAV mono de 16 bits que se repite sin cortes.
 */

export type TipoSonido = 'lluvia' | 'olas' | 'acordes';

export const FRECUENCIA = 22050;
export const SEGUNDOS = 24;
/** El final se funde con el inicio durante este tiempo, para que al repetirse no se note el corte. */
const FUNDIDO = 1.5;

export const SONIDOS: { tipo: TipoSonido; titulo: string; detalle: string }[] = [
  { tipo: 'lluvia', titulo: 'Lluvia suave', detalle: 'Como una tarde de lluvia desde casa' },
  { tipo: 'olas', titulo: 'Olas del mar', detalle: 'Olas que llegan despacio a la orilla' },
  { tipo: 'acordes', titulo: 'Música suave', detalle: 'Acordes largos y tranquilos' },
];

function lluvia(n: number, azar: Azar): Float32Array {
  const s = new Float32Array(n);
  let bajo = 0;
  let medio = 0;
  let gota = 0;
  for (let i = 0; i < n; i++) {
    const ruido = azar() * 2 - 1;
    bajo += 0.04 * (ruido - bajo);
    medio += 0.35 * (ruido - medio);
    // Gotas: golpecitos sueltos que se apagan rápido.
    if (azar() < 0.0009) gota = 0.6 + azar() * 0.4;
    gota *= 0.9965;
    s[i] = bajo * 1.4 + (medio - bajo) * 0.5 + (azar() * 2 - 1) * gota * 0.25;
  }
  return s;
}

function olas(n: number, azar: Azar): Float32Array {
  const s = new Float32Array(n);
  const periodo = 8 * FRECUENCIA; // una ola cada 8 s
  let cafe = 0;
  let suave = 0;
  for (let i = 0; i < n; i++) {
    cafe = (cafe + (azar() * 2 - 1) * 0.02) * 0.998;
    const fase = (i % periodo) / periodo;
    const ola = Math.pow(Math.sin(Math.PI * fase), 2);
    suave += (0.02 + 0.2 * ola) * ((azar() * 2 - 1) - suave);
    s[i] = cafe * (0.3 + 0.7 * ola) * 6 + suave * ola * 0.5;
  }
  return s;
}

/** Do mayor, La menor, Fa mayor, Sol mayor: cada uno 6 s, con entradas y salidas suaves. */
const ACORDES = [
  [130.81, 196.0, 261.63, 329.63],
  [110.0, 164.81, 220.0, 261.63],
  [87.31, 174.61, 220.0, 261.63],
  [98.0, 146.83, 196.0, 246.94],
];

/**
 * Cada acorde suena 8 s (6 s más 2 s de fundido con el siguiente). Los senos se calculan con una
 * recurrencia (dos operaciones por muestra) en vez de Math.sin: es varias veces más rápido en el celular.
 * `n` es la duración del ciclo y `total` la del búfer (ciclo + fundido); lo que pasa de `n` se escribe
 * también al inicio, con la misma fase, para que el ciclo se repita sin saltos.
 */
function acordes(n: number, total: number): Float32Array {
  const s = new Float32Array(total);
  const paso = 6 * FRECUENCIA;
  const largo = 8 * FRECUENCIA;
  // Entrada y salida suave (seno al cuadrado), igual para todos los acordes: se calcula una vez.
  const envolvente = new Float32Array(largo);
  for (let d = 0; d < largo; d++) {
    const e = Math.sin((Math.PI * d) / largo);
    envolvente[d] = e * e;
  }
  for (let a = 0; a < ACORDES.length; a++) {
    const inicio = a * paso;
    const frecuencias = ACORDES[a].flatMap((f) => [f, 2 * f]);
    const pesos = ACORDES[a].flatMap(() => [1, 0.25]);
    for (let k = 0; k < frecuencias.length; k++) {
      const w = (2 * Math.PI * frecuencias[k]) / FRECUENCIA;
      const c = 2 * Math.cos(w);
      let y1 = Math.sin(-w);
      let y2 = Math.sin(-2 * w);
      const peso = pesos[k];
      for (let d = 0; d < largo; d++) {
        const y = c * y1 - y2;
        y2 = y1;
        y1 = y;
        const v = envolvente[d] * peso * y;
        const i = inicio + d;
        if (i < total) s[i] += v;
        if (i >= n) s[i - n] += v;
      }
    }
  }
  return s;
}

/** Genera el WAV completo (encabezado + datos). */
export function generarWav(tipo: TipoSonido, segundos = SEGUNDOS, azar: Azar = crearAzar(11)): Uint8Array {
  const n = Math.round(segundos * FRECUENCIA);
  const extra = Math.round(FUNDIDO * FRECUENCIA);
  const crudo = tipo === 'lluvia' ? lluvia(n + extra, azar) : tipo === 'olas' ? olas(n + extra, azar) : acordes(n, n + extra);

  // Funde la cola en el inicio: la última muestra del ciclo queda pegada a la primera.
  // Los acordes ya escriben su cola al inicio con la misma fase; no necesitan el fundido.
  const ciclo = crudo.slice(0, n);
  for (let i = 0; tipo !== 'acordes' && i < extra && i < n; i++) {
    const k = i / extra;
    ciclo[i] = crudo[i] * k + crudo[n + i] * (1 - k);
  }

  let pico = 0;
  for (let i = 0; i < n; i++) pico = Math.max(pico, Math.abs(ciclo[i]));
  const escala = pico > 0 ? 0.55 / pico : 0;

  const bytes = new Uint8Array(44 + n * 2);
  const v = new DataView(bytes.buffer);
  const texto = (pos: number, t: string) => {
    for (let i = 0; i < t.length; i++) v.setUint8(pos + i, t.charCodeAt(i));
  };
  texto(0, 'RIFF');
  v.setUint32(4, 36 + n * 2, true);
  texto(8, 'WAVE');
  texto(12, 'fmt ');
  v.setUint32(16, 16, true);
  v.setUint16(20, 1, true); // PCM
  v.setUint16(22, 1, true); // mono
  v.setUint32(24, FRECUENCIA, true);
  v.setUint32(28, FRECUENCIA * 2, true);
  v.setUint16(32, 2, true);
  v.setUint16(34, 16, true);
  texto(36, 'data');
  v.setUint32(40, n * 2, true);
  // Int16Array escribe en el orden de bytes del equipo; todos los celulares actuales usan little-endian, como WAV.
  const muestras = new Int16Array(bytes.buffer, 44, n);
  for (let i = 0; i < n; i++) {
    const m = ciclo[i] * escala;
    muestras[i] = (m > 1 ? 1 : m < -1 ? -1 : m) * 32767;
  }
  return bytes;
}
