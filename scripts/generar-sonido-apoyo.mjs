// Genera assets/sonidos/apoyo.wav: el sonido de los avisos de apoyo al acompañante (spec 015).
// PROVISIONAL: dos campanadas suaves, repetidas, distintas del sonido de los recordatorios (el del celular).
// Uso: node scripts/generar-sonido-apoyo.mjs
import { writeFileSync } from 'node:fs';

const MUESTRAS = 22050; // por segundo; alcanza para una campanada y deja el archivo pequeño
const DURACION = 1.8;
const notas = [
  { hz: 880, en: 0.0 }, { hz: 660, en: 0.3 }, // "din-don"
  { hz: 880, en: 0.9 }, { hz: 660, en: 1.2 },
];

const total = Math.round(MUESTRAS * DURACION);
const onda = new Float64Array(total);
for (const { hz, en } of notas) {
  const inicio = Math.round(en * MUESTRAS);
  for (let i = inicio; i < total; i++) {
    const t = (i - inicio) / MUESTRAS;
    const ataque = Math.min(1, t / 0.005); // sin chasquido al empezar
    const caida = Math.exp(-t * 4.5);
    // Fundamental y dos armónicos, como una campana pequeña.
    onda[i] += ataque * caida * (Math.sin(2 * Math.PI * hz * t) + 0.35 * Math.sin(2 * Math.PI * hz * 2.01 * t) + 0.12 * Math.sin(2 * Math.PI * hz * 3.02 * t));
  }
}
const pico = onda.reduce((m, v) => Math.max(m, Math.abs(v)), 0);
const datos = Buffer.alloc(total * 2);
onda.forEach((v, i) => {
  const final = Math.min(1, (total - i) / (MUESTRAS * 0.05)); // se apaga al final
  datos.writeInt16LE(Math.round((v / pico) * 0.8 * final * 32767), i * 2);
});

// Encabezado WAV: PCM, 16 bits, mono.
const cabeza = Buffer.alloc(44);
cabeza.write('RIFF', 0);
cabeza.writeUInt32LE(36 + datos.length, 4);
cabeza.write('WAVEfmt ', 8);
cabeza.writeUInt32LE(16, 16);
cabeza.writeUInt16LE(1, 20);
cabeza.writeUInt16LE(1, 22);
cabeza.writeUInt32LE(MUESTRAS, 24);
cabeza.writeUInt32LE(MUESTRAS * 2, 28);
cabeza.writeUInt16LE(2, 32);
cabeza.writeUInt16LE(16, 34);
cabeza.write('data', 36);
cabeza.writeUInt32LE(datos.length, 40);
writeFileSync(new URL('../assets/sonidos/apoyo.wav', import.meta.url), Buffer.concat([cabeza, datos]));
