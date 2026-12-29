import { Azar, barajar } from './azar';

/**
 * "Ordena las letras" (spec 010). Palabras cotidianas y amables, sin acentos ni ñ,
 * para que el teclado de letras sea simple. La palabra se elige y se revuelve al momento.
 */

export type NivelPalabra = 'facil' | 'medio' | 'dificil';

export const PALABRAS: Record<NivelPalabra, readonly string[]> = {
  // 4 y 5 letras
  facil: [
    'CASA', 'MESA', 'GATO', 'PERRO', 'FLOR', 'LUNA', 'LECHE', 'MANGO', 'PERA', 'ROSA',
    'NUBE', 'LAGO', 'PLAYA', 'SILLA', 'CAMA', 'LIBRO', 'PLATO', 'VASO', 'TACO', 'ARROZ',
    'QUESO', 'CIELO', 'NIETO', 'NIETA', 'AMIGO', 'AMIGA', 'HOJA', 'PATO', 'VACA', 'PIANO',
    'RADIO', 'CARTA', 'BAILE', 'CANTO', 'RISA', 'BESO', 'FRESA', 'MIEL', 'SOPA', 'TORTA',
    'CEBRA', 'ELOTE', 'PASEO', 'SALSA', 'PALMA', 'TRIGO', 'NOCHE', 'TARDE', 'PLUMA', 'DULCE',
  ],
  // 6 y 7 letras
  medio: [
    'ABRAZO', 'CAMINO', 'VENTANA', 'FAMILIA', 'ABUELO', 'ABUELA', 'MANZANA', 'NARANJA', 'PALOMA', 'CAMISA',
    'PUERTA', 'COCINA', 'TOMATE', 'ZAPATO', 'CONEJO', 'CABALLO', 'GALLINA', 'PELOTA', 'DOMINGO', 'VERANO',
    'TAMALES', 'CANELA', 'GIRASOL', 'PALMERA', 'BOSQUE', 'PAISAJE', 'AMISTAD', 'SONRISA', 'PARQUE', 'MERCADO',
    'FIESTA', 'PINTURA', 'TEJIDO', 'BORDADO', 'LIBRETA', 'MALETA', 'ESPEJO', 'CORTINA', 'COBIJA', 'GUAYABA',
    'LAVANDA', 'HAMACA', 'JARRITO', 'MACETA', 'SEMILLA', 'POSTRE', 'CEREZA', 'DURAZNO', 'PLANETA', 'VIOLETA',
  ],
  // 8 a 10 letras
  dificil: [
    'GUITARRA', 'MARIPOSA', 'ESTRELLA', 'PRIMAVERA', 'INVIERNO', 'CHOCOLATE', 'VAINILLA', 'ALMOHADA', 'SOMBRERO', 'GIRASOLES',
    'MARIACHI', 'AGUACATE', 'ZANAHORIA', 'CALABAZA', 'CACAHUATE', 'BICICLETA', 'ATARDECER', 'AMANECER', 'VACACIONES', 'MERMELADA',
    'HORTENSIA', 'TULIPANES', 'PAPALOTE', 'CARRUSEL', 'DESAYUNO', 'MERIENDA', 'TRANQUILO', 'SERENIDAD', 'ESPERANZA', 'BIENESTAR',
    'CAMINATA', 'NOCHEBUENA', 'MANDARINA', 'FRAMBUESA', 'ZAPATILLA', 'CUADERNO', 'ACUARELA', 'CRUCIGRAMA', 'JARDINERO', 'PASTELERO',
  ],
};

export type Palabra = { palabra: string; letras: string[] };

/** Revuelve las letras; nunca deja la palabra igual a la original. */
export function revolver(palabra: string, azar: Azar = Math.random): string[] {
  const letras = palabra.split('');
  if (new Set(letras).size < 2) return letras;
  let revuelta = barajar(letras, azar);
  while (revuelta.join('') === palabra) revuelta = barajar(letras, azar);
  return revuelta;
}

/** Elige una palabra del nivel, distinta de la anterior si se da. */
export function nuevaPalabra(nivel: NivelPalabra, azar: Azar = Math.random, anterior?: string): Palabra {
  const lista = PALABRAS[nivel].filter((p) => p !== anterior);
  const palabra = lista[Math.floor(azar() * lista.length)];
  return { palabra, letras: revolver(palabra, azar) };
}

/**
 * Pista: deja las letras tocadas hasta donde van bien y agrega la siguiente correcta.
 * `usadas` son los índices de `letras` tocados en orden. Devuelve los nuevos índices.
 */
export function aplicarPista(palabra: string, letras: string[], usadas: number[]): number[] {
  let bien = 0;
  while (bien < usadas.length && letras[usadas[bien]] === palabra[bien]) bien++;
  const conservadas = usadas.slice(0, bien);
  if (bien >= palabra.length) return conservadas;
  const siguiente = letras.findIndex((l, i) => l === palabra[bien] && !conservadas.includes(i));
  return siguiente === -1 ? conservadas : [...conservadas, siguiente];
}

export function formada(letras: string[], usadas: number[]): string {
  return usadas.map((i) => letras[i]).join('');
}
