// Genera los PNG de assets/ a partir de assets/fuente/tulipan.svg.
// Uso: npm run iconos  (Node 22.18 o más nuevo, porque lee los colores directo de src/theme/index.ts)
import { readFileSync, writeFileSync } from 'node:fs';
import { Resvg } from '@resvg/resvg-js';
import { colores } from '../src/theme/index.ts';

const assets = new URL('../assets/', import.meta.url);
const fuente = readFileSync(new URL('fuente/tulipan.svg', assets), 'utf8');
const tulipan = fuente.replace(/<!--[\s\S]*?-->/g, '').replace(/^\s*<svg[^>]*>|<\/svg>\s*$/g, '');
const atributos = 'stroke-width="4" stroke-linecap="round" stroke-linejoin="round"';

const blanco = tulipan.replace(/#[0-9a-f]{6}/gi, colores.blanco);

/**
 * `vista`: unidades del dibujo que abarca el lienzo; más grande = tulipán más pequeño.
 * 98 deja la figura dentro de la zona segura de Android (círculo de 66/108).
 */
const iconos = [
  { nombre: 'icon', lado: 1024, vista: 80, dibujo: tulipan, fondo: colores.fondo },
  { nombre: 'android-icon-foreground', lado: 1024, vista: 98, dibujo: tulipan },
  { nombre: 'android-icon-background', lado: 1024, vista: 98, dibujo: '', fondo: colores.fondo },
  { nombre: 'android-icon-monochrome', lado: 1024, vista: 98, dibujo: blanco },
  { nombre: 'splash-icon', lado: 1024, vista: 98, dibujo: tulipan },
  // Barra de estado de Android: solo cuenta la silueta, por eso va en blanco.
  { nombre: 'notification-icon', lado: 96, vista: 62, dibujo: blanco },
  { nombre: 'favicon', lado: 48, vista: 62, dibujo: tulipan, fondo: colores.fondo },
];

for (const { nombre, lado, vista, dibujo, fondo } of iconos) {
  // El tulipán está centrado en (32, 32.5).
  const viewBox = `${32 - vista / 2} ${32.5 - vista / 2} ${vista} ${vista}`;
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${lado}" height="${lado}" viewBox="${viewBox}" ${atributos}>${dibujo}</svg>`;
  writeFileSync(new URL(`${nombre}.png`, assets), new Resvg(svg, { background: fondo, font: { loadSystemFonts: false } }).render().asPng());
  console.log(`assets/${nombre}.png  ${lado}×${lado}`);
}
