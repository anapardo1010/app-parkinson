import { colores } from '@/theme';
import { fechaConAnio } from '@/lib/fechas';
import type { ResumenConsulta } from './calculo';

/**
 * El resumen como página HTML para expo-print (spec 006). Puro: sin base de datos ni módulos nativos.
 * Todo va en la misma página (letra del sistema, estilos en línea): no pide nada de internet.
 */

const escapar = (t: string) =>
  t.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;');

const ESTILO = `
  body { font-family: -apple-system, Roboto, "Helvetica Neue", Arial, sans-serif; color: ${colores.texto}; font-size: 14pt; line-height: 1.45; margin: 28px; }
  h1 { font-size: 20pt; margin: 0 0 4px; }
  .periodo { color: ${colores.textoSecundario}; margin: 0 0 18px; }
  h2 { font-size: 15pt; margin: 18px 0 6px; padding-top: 10px; border-top: 1px solid ${colores.borde}; }
  p { margin: 0 0 6px; }
  .nota { white-space: pre-wrap; }
  .pie { margin-top: 28px; color: ${colores.textoSecundario}; font-size: 12pt; }
`;

export function htmlDelResumen(r: ResumenConsulta, nota: string | null, generado: Date): string {
  const secciones = r.secciones
    .map((s) => `<h2>${escapar(s.titulo)}</h2>\n${s.lineas.map((l) => `<p>${escapar(l)}</p>`).join('\n')}`)
    .join('\n');
  const notas = nota?.trim() ? `<h2>Notas para el médico</h2>\n<p class="nota">${escapar(nota.trim())}</p>` : '';
  return `<!DOCTYPE html>
<html lang="es-MX">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${escapar(r.titulo)}</title>
<style>${ESTILO}</style>
</head>
<body>
<h1>${escapar(r.titulo)}</h1>
<p class="periodo">${escapar(r.periodo)}</p>
${secciones}
${notas}
<p class="pie">${escapar(`Hecho con Tulipán el ${fechaConAnio(generado)}. Solo muestra lo que se registró en la app.`)}</p>
</body>
</html>`;
}
