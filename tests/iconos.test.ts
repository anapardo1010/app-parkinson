import { readFileSync } from 'fs';
import { join } from 'path';
import { Resvg } from '@resvg/resvg-js';
import { colores } from '@/theme';

const raiz = join(__dirname, '..');
const leer = (ruta: string) => readFileSync(join(raiz, ruta));
const { expo } = JSON.parse(leer('app.json').toString());

/** Lee los píxeles RGBA de un PNG dibujándolo con resvg. */
function pixeles(ruta: string) {
  const png = leer(ruta);
  const ancho = png.readUInt32BE(16);
  const alto = png.readUInt32BE(20);
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" width="${ancho}" height="${alto}"><image width="${ancho}" height="${alto}" xlink:href="data:image/png;base64,${png.toString('base64')}"/></svg>`;
  return { ancho, alto, datos: new Resvg(svg, { font: { loadSystemFonts: false } }).render().pixels };
}

/** Color de un píxel como número (como número, no texto: son un millón de píxeles por imagen). */
const color = (datos: Uint8Array, i: number) => datos[i] * 65536 + datos[i + 1] * 256 + datos[i + 2];
const numero = (hex: string) => parseInt(hex.slice(1), 16);

describe('íconos', () => {
  it('el SVG fuente tiene los mismos trazos que el componente Tulipan', () => {
    const trazos = (texto: string) => [...texto.matchAll(/\bd="([^"]+)"/g)].map((m) => m[1]);
    const componente = leer('src/components/Icono.tsx').toString().split('export function Tulipan')[1];
    const fuente = trazos(leer('assets/fuente/tulipan.svg').toString());
    expect(fuente).toHaveLength(3);
    expect(fuente).toEqual(trazos(componente));
  });

  it('el SVG fuente usa solo colores del tema', () => {
    const usados = new Set(leer('assets/fuente/tulipan.svg').toString().match(/#[0-9a-f]{6}/gi));
    expect([...usados].sort()).toEqual([colores.verde, colores.coral].sort());
  });

  it.each([
    ['icon', 1024],
    ['android-icon-foreground', 1024],
    ['android-icon-background', 1024],
    ['android-icon-monochrome', 1024],
    ['splash-icon', 1024],
    ['notification-icon', 96],
    ['favicon', 48],
  ])('%s.png mide %i px', (nombre, lado) => {
    const { ancho, alto } = pixeles(`assets/${nombre}.png`);
    expect([ancho, alto]).toEqual([lado, lado]);
  });

  it.each(['icon', 'android-icon-foreground', 'splash-icon', 'favicon'])('%s.png muestra el tulipán con sus colores', (nombre) => {
    const { datos } = pixeles(`assets/${nombre}.png`);
    const vistos = new Set<number>();
    for (let i = 0; i < datos.length; i += 4) if (datos[i + 3] === 255) vistos.add(color(datos, i));
    expect(vistos.has(numero(colores.coral))).toBe(true);
    expect(vistos.has(numero(colores.verde))).toBe(true);
  });

  it('icon.png es opaco, con el fondo del tema', () => {
    const { datos } = pixeles('assets/icon.png');
    let transparentes = 0;
    for (let i = 3; i < datos.length; i += 4) if (datos[i] !== 255) transparentes++;
    expect(transparentes).toBe(0);
    expect(color(datos, 0)).toBe(numero(colores.fondo));
  });

  it('android-icon-background.png es liso, del color de fondo del tema', () => {
    const { datos } = pixeles('assets/android-icon-background.png');
    const fondo = numero(colores.fondo);
    let distintos = 0;
    for (let i = 0; i < datos.length; i += 4) if (color(datos, i) !== fondo || datos[i + 3] !== 255) distintos++;
    expect(distintos).toBe(0);
  });

  // Android recorta el ícono: solo se garantiza un círculo de 66 dp dentro de 108 dp.
  it.each(['android-icon-foreground', 'android-icon-monochrome', 'splash-icon'])('%s.png cabe en la zona segura', (nombre) => {
    const { ancho, datos } = pixeles(`assets/${nombre}.png`);
    let maximo = 0;
    for (let i = 0; i < datos.length / 4; i++) {
      if (datos[i * 4 + 3] === 0) continue;
      maximo = Math.max(maximo, Math.hypot((i % ancho) - ancho / 2, Math.floor(i / ancho) - ancho / 2));
    }
    expect(maximo).toBeGreaterThan(ancho * 0.2);
    expect(maximo).toBeLessThanOrEqual((ancho * 66) / 108 / 2);
  });

  it.each(['android-icon-monochrome', 'notification-icon'])('%s.png usa un solo color, sin degradados', (nombre) => {
    const { datos } = pixeles(`assets/${nombre}.png`);
    const usados = new Set<number>();
    for (let i = 0; i < datos.length; i += 4) if (datos[i + 3] === 255) usados.add(color(datos, i));
    expect([...usados]).toEqual([numero(colores.blanco)]);
  });

  it('la pantalla de inicio usa splash-icon.png', () => {
    const [, opciones] = expo.plugins.find((p: unknown) => Array.isArray(p) && p[0] === 'expo-splash-screen');
    expect(opciones).toMatchObject({ image: './assets/splash-icon.png', backgroundColor: colores.fondo });
  });
});
