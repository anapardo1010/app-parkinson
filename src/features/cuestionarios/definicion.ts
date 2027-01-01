import animoDiario from '@/config/cuestionarios/animo-diario.json';
import gds15 from '@/config/cuestionarios/gds-15.json';
import pas from '@/config/cuestionarios/pas.json';
import perfilInicial from '@/config/cuestionarios/perfil-inicial.json';
import sintomasSemanal from '@/config/cuestionarios/sintomas-semanal.json';

/**
 * Forma de un archivo de cuestionario en src/config/cuestionarios/.
 *
 * Cuando el neurólogo o el psicólogo definan un instrumento, se crea o reemplaza
 * el archivo JSON (subiendo "version") y se marca "provisional": false. La app no se reprograma:
 * al iniciar, carga los instrumentos en las tablas instrumento / pregunta / opcion_respuesta.
 *
 * Una escala publicada (spec 002) usa además:
 *  - partes: la instrucción que va sobre cada pregunta y las opciones que comparten. Cada pregunta dice su `parte`.
 *  - inversa: en esa pregunta los puntos van al revés (en el GDS-15, "No" vale 1). En la base, cada opción ya lleva sus puntos.
 *  - corte: desde qué puntaje se sugiere comentarlo con el médico. Nunca es un diagnóstico.
 *  - cadaDias: cada cuánto sale la tarjeta en Hoy. lineaDeAyuda: se muestra al final, sin importar el puntaje.
 *  - fuente: la cita corta que ve la persona. cita: la completa.
 * Cambiar cualquier texto o puntaje pide subir `version` y una migración de Supabase.
 */
export type OpcionConfig = { etiqueta: string; valor: number | null };

export type PreguntaConfig = {
  texto: string;
  tipoRespuesta: 'escala' | 'opcion' | 'numero' | 'texto';
  minimo?: number;
  maximo?: number;
  etiquetaMinimo?: string;
  etiquetaMaximo?: string;
  obligatoria?: boolean;
  opciones?: OpcionConfig[];
  parte?: string;
  inversa?: boolean;
};

export type ParteConfig = { codigo: string; instruccion: string; opciones: OpcionConfig[] };

export type InstrumentoConfig = {
  codigo: string;
  nombre: string;
  version: number;
  tipo: 'animo' | 'sintomas' | 'perfil' | 'calidad_vida';
  frecuencia: string;
  quienResponde: string;
  licencia: string | null;
  provisional: boolean;
  nota?: string;
  fuente?: string;
  cita?: string;
  cadaDias?: number;
  corte?: { minimo: number; provisional: boolean; cita: string };
  lineaDeAyuda?: boolean;
  partes?: ParteConfig[];
  preguntas: PreguntaConfig[];
};

export const INSTRUMENTOS: InstrumentoConfig[] = [
  animoDiario as InstrumentoConfig,
  sintomasSemanal as InstrumentoConfig,
  perfilInicial as InstrumentoConfig,
  gds15 as InstrumentoConfig,
  pas as InstrumentoConfig,
];

export const configDe = (codigo: string, version: number) => INSTRUMENTOS.find((i) => i.codigo === codigo && i.version === version) ?? null;

export const parteDe = (inst: InstrumentoConfig, p: PreguntaConfig) => inst.partes?.find((x) => x.codigo === p.parte) ?? null;

/** Opciones de una pregunta con sus puntos, ya volteados si es inversa. */
export function opcionesDePregunta(inst: InstrumentoConfig, p: PreguntaConfig): OpcionConfig[] {
  const opciones = p.opciones ?? parteDe(inst, p)?.opciones ?? [];
  if (!p.inversa) return opciones;
  const maximo = Math.max(...opciones.map((o) => o.valor ?? 0));
  return opciones.map((o) => ({ ...o, valor: o.valor === null ? null : maximo - o.valor }));
}

export const idInstrumento = (codigo: string, version: number) => `${codigo}-v${version}`;
export const idPregunta = (instrumentoId: string, orden: number) => `${instrumentoId}-p${orden}`;
export const idOpcion = (preguntaId: string, orden: number) => `${preguntaId}-o${orden}`;

/** Puntaje simple provisional: suma de los valores numéricos. Los especialistas definirán el real. */
export function puntajeSimple(valores: (number | null)[]): number | null {
  const numeros = valores.filter((v): v is number => typeof v === 'number');
  return numeros.length ? numeros.reduce((a, b) => a + b, 0) : null;
}
