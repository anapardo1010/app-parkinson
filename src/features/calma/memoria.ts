import { Azar, barajar } from './azar';

/** Juego de memoria (spec 010): las figuras se eligen y se barajan al momento. */

export type NivelMemoria = 'facil' | 'medio' | 'dificil';

export const PAREJAS_POR_NIVEL: Record<NivelMemoria, number> = { facil: 3, medio: 4, dificil: 6 };

/** Figuras disponibles: un emoji grande y su nombre (para lectores de pantalla y para quien no distinga la figura). */
export const FIGURAS = [
  { clave: 'sol', emoji: '☀️', nombre: 'Sol' },
  { clave: 'flor', emoji: '🌷', nombre: 'Tulipán' },
  { clave: 'gato', emoji: '🐱', nombre: 'Gato' },
  { clave: 'perro', emoji: '🐶', nombre: 'Perro' },
  { clave: 'manzana', emoji: '🍎', nombre: 'Manzana' },
  { clave: 'luna', emoji: '🌙', nombre: 'Luna' },
  { clave: 'pez', emoji: '🐟', nombre: 'Pez' },
  { clave: 'casa', emoji: '🏠', nombre: 'Casa' },
  { clave: 'arbol', emoji: '🌳', nombre: 'Árbol' },
  { clave: 'mariposa', emoji: '🦋', nombre: 'Mariposa' },
  { clave: 'taza', emoji: '☕', nombre: 'Taza' },
  { clave: 'guitarra', emoji: '🎸', nombre: 'Guitarra' },
] as const;

export type Figura = (typeof FIGURAS)[number];

export function crearCartas(nivel: NivelMemoria, azar: Azar = Math.random): Figura[] {
  const elegidas = barajar(FIGURAS, azar).slice(0, PAREJAS_POR_NIVEL[nivel]);
  return barajar([...elegidas, ...elegidas], azar);
}
