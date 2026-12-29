# Plan — Spec 010 Calma

**Objetivo:** que la pantalla de calma tenga solo relajación y juegos, todos funcionales y sin conexión.

**Arquitectura:** la lógica pura (generadores) vive en `src/features/calma/` y se prueba con Jest.
Las pantallas en `src/app/calma/`. El contenido sigue en la tabla `contenido`; las versiones 4 y 5 de la base
actualizan enlaces y marcan con `eliminado_en` lo que se quita.

## Archivos

| Archivo | Qué hace |
| --- | --- |
| `src/features/calma/azar.ts` | `type Azar = () => number`, `crearAzar(semilla)`, `barajar(lista, azar)` |
| `src/features/calma/sudoku.ts` | `generarSudoku(tamano: 4 \| 6, azar?)` → `{ tamano, cajaFilas, cajaColumnas, inicial, solucion }`; `contarSoluciones(tablero, tamano, limite)` |
| `src/features/calma/palabras.ts` | `PALABRAS`, `NivelPalabra`, `nuevaPalabra(nivel, azar?)` → `{ palabra, letras }` |
| `src/features/calma/memoria.ts` | `NivelMemoria`, `PAREJAS_POR_NIVEL` (3, 4, 6), `crearCartas(nivel, azar?)` |
| `src/features/calma/sonido.ts` | `TipoSonido` (`lluvia`, `olas`, `acordes`), `generarWav(tipo, segundos, azar?)` → `Uint8Array` |
| `src/features/calma/reproductor.ts` | `uriDeSonido(tipo)`: escribe el WAV en caché (celular) o crea un blob (web) |
| `src/features/calma/useSonidoDeFondo.ts` | Música de fondo de la respiración, con encendido y apagado |
| `src/components/calma.tsx` | `SelectorNivel` (segmentos grandes) compartido por los juegos |
| `src/app/calma/{respiracion,sonidos,memoria,sudoku,palabras}.tsx` | Pantallas |
| `src/app/off.tsx` | Grupos "Para relajarse" y "Juegos"; sin textos de ejemplo |
| `src/data/semilla.ts`, `src/data/repositorio.ts` | `actualizarCalma` y `PRAGMA user_version = 5` |
| `tests/calma.test.ts` | Pruebas de generadores y de la migración |

## Tareas

1. Generadores + pruebas (sudoku con solución única para 4×4 y 6×6 con varias semillas; palabra revuelta
   ≠ original y mismas letras; parejas por nivel; WAV con `RIFF`, `WAVE`, 22 050 Hz y tamaño correcto).
2. Migración v5 + prueba: el contenido de calma solo tiene tipos `respiracion`, `musica`, `juego`; todos con enlace `app:`.
3. Pantallas y `off.tsx`.
4. `npx expo install expo-audio expo-file-system`, `npm run typecheck`, `npm test`.

## A revisar a mano

- Sudoku: tocar una casilla fija no hace nada; un número que choca se marca con ícono y texto.
- Palabras: palabras con letras repetidas (p. ej. "ARROZ") se pueden armar en cualquier orden de esas letras.
- Sonido: al salir de la pantalla el sonido se detiene; al poner el celular en silencio en iPhone sigue sonando.
- Respiración: la bocina apaga y prende la música; al salir se detiene.
- Memoria difícil (12 tarjetas) cabe en pantalla con tarjetas de al menos 56 px.
