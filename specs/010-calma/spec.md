# Spec 010 — Calma en un off: relajación y juegos

Estado: **implementado en la demo** (tiempos de respiración: los puede ajustar el psicólogo)

Amplía la pantalla de calma del spec 009. Deja de ser contenido de ejemplo: todo lo que aparece funciona.

## Para quién

La persona con Parkinson durante un off, o su acompañante que le ayuda.

## Qué debe hacer

### Relajación (sin usar las manos)

1. **Respiración guiada.** 4 s inhalar, 6 s exhalar, 6 ciclos. De fondo suenan los acordes suaves
   (el mismo sonido de "Sonidos tranquilos"). Un botón con bocina y texto ("Música: sí / no") la
   activa o desactiva. Empieza activada.
2. **Sonidos tranquilos.** La app genera el sonido al momento (lluvia, olas, acordes suaves) y lo
   repite sin cortes. Junto al sonido se ve una imagen que se mueve despacio. Botón grande para pausar.
   No se guardan archivos de audio en la app.

### Juegos (se crean al abrirlos)

Ninguno tiene tiempo. Solo toques simples. Cada uno tiene niveles, "pista" y "juego nuevo".

3. **Memoria.** Fácil 6 tarjetas, medio 8, difícil 12.
4. **Sudoku.** Fácil 4×4, medio 6×6. Cada tablero tiene una sola solución. Se elige una casilla y luego
   un número de un teclado grande. Los errores se señalan con texto e ícono, no solo con color.
5. **Ordena las letras.** Una palabra cotidiana con las letras revueltas como botones grandes. Se tocan
   en orden; "borrar" quita la última. Fácil 4–5 letras, medio 6–7, difícil 8 o más.

### Lo que se quita

Meditación guiada (la voz del celular sonaba demasiado robótica), podcast, película, libro y los textos "contenido de ejemplo: lo elegirá y revisará el equipo".
Esos contenidos se marcan con `eliminado_en`; no se borran.

## Reglas

| Regla | Valor |
| --- | --- |
| Generación | Tableros y palabras se crean en el momento; no se guardan |
| Sudoku | Tablero completo al azar y se quitan casillas mientras siga habiendo una sola solución |
| Palabras | Lista fija de palabras cotidianas y amables en `src/features/calma/palabras.ts`; la revuelta nunca queda igual a la palabra |
| Sonido | WAV generado en el celular (mono, 22 050 Hz), unos 20 s, que se repite |
| Sin internet | Todo funciona sin conexión |
| Accesibilidad | Casillas y botones de 56 px o más; texto de 16 px o más |

## No hace

- No pide datos de salud ni guarda resultados de los juegos.
- No abre apps de terceros (Netflix, YouTube, etc.).
- No sudoku 9×9: sus casillas no caben a 56 px en un celular.

## Criterios de aceptación

- [x] La pantalla de calma muestra solo relajación y juegos, sin textos de ejemplo.
- [x] Un sudoku generado tiene exactamente una solución (pruebas en `tests/calma.test.ts`).
- [x] La palabra revuelta usa las mismas letras y no es igual a la original.
- [x] La memoria crea el número correcto de parejas por nivel.
- [x] El WAV generado tiene encabezado válido y la duración pedida.
- [x] En "Ordena las letras", la palabra completa se ve entera aun en pantallas de 320 px.

## Pendiente (psicólogo)

- Tiempos de respiración.
- Si se agrega una meditación grabada por una persona.
- Si se agregan canciones reales con licencia libre (CC0).
