# Spec 020 — Aprende · Plan de implementación

> **Para agentes:** usar superpowers:executing-plans. Prueba que falla → código → prueba que pasa → commit.

**Meta:** Aprende muestra el podcast con sus episodios reales, también sin internet, y ya no tiene contenido ficticio.

**Arquitectura:** el podcast es un renglón de `contenido` (tipo `fuente`) en la semilla y en una migración; los cambios bajan con
la sincronización. Al abrir Aprende se lee el feed público, y lo descargado se guarda en una tabla que solo existe en el celular.

**Spec:** `specs/020-aprende/spec.md`.

## Decisiones (van en el PR)

1. **Sin columna nueva en `contenido`.** `enlace` guarda `https://www.youtube.com/channel/UC…`: abre el canal y de ahí sale el id
   para el feed. Una fuente cuyo enlace no es un canal muestra su tarjeta con "Ver el sitio", sin episodios.
2. **Tabla local `fuente_descarga`** (versión 11): una fila por fuente, con la fecha y la lista en JSON. Cada descarga reemplaza la
   anterior de una vez; no es un dato de la persona ni un registro clínico.
3. **Las miniaturas se guardan dentro de esa lista** (unos 15 KB cada una). Las que ya estaban no se vuelven a bajar.
4. **`contenido` ahora baja con la sincronización** y actualiza lo que cambie: así se agrega o retira una fuente sin programar.
5. **Las 6 horas cuentan desde la última descarga que sí funcionó.** Si falló, se intenta otra vez al volver a abrir Aprende.
6. **Sin filtros:** solo queda un tipo de contenido.
7. **El directorio va antes de los episodios,** para no tener que recorrer 10 para llegar a él.

## Restricciones

- Texto de 16 px o más (18 en cuerpo), toques de 56 px o más, "usted". Colores y letra solo de `src/theme`.
- Al pedir el feed: sin cookies ni ningún dato de la persona. Solo se aceptan enlaces `https://`.
- Supabase: instancia aparte (`tulipan020`, puertos 563xx) desde una copia temporal; se apaga al terminar.

## Foco de revisión

1. Celular con la versión 10: lo ficticio se retira sin borrarse y aparece el podcast (T1).
2. Internet que se corta a la mitad o una página que no es un feed: se conserva lo guardado (T3).
3. Una miniatura falla: el episodio aparece igual y se reintenta en la siguiente descarga (T3).
4. Reloj del celular movido: una fecha de descarga en el futuro no detiene las actualizaciones (T3).
5. Aprende abierto dos veces seguidas: una sola descarga (T3).

## Tareas

### T1 · Datos: versión local 11, semilla, migración 0007 y bajada
`esquema/versiones.ts`, `repositorio/arranque.ts`, `semilla/aprende.ts` (`FUENTES`, `sembrarAprende(db)`), `semilla/base.ts`,
`semilla/catalogos.ts`, `nube/tablas.ts`, `supabase/migrations/0007_aprende.sql`, `supabase/tests/`.
- [x] Pruebas: base nueva, paso de la 10 a la 11, semilla igual a las migraciones, una fuente nueva o retirada llega al celular.

### T2 · Leer el feed
`features/aprende/feed.ts`: `canalDe(enlace): string | null` · `feedDe(canal): string` · `leerFeed(xml): EpisodioFeed[]`.
- [x] Pruebas con `tests/feed-ejemplo.xml`: título, fecha, enlace, miniatura, acentos, orden, máximo 10.

### T3 · Guardar y actualizar
`repositorio/contenido.ts`: `fuentesAprende(db): Fuente[]` · `guardarEpisodios(db, fuenteId, episodios, momento)`.
`features/aprende/actualizar.ts`: `actualizarFuentes(db, pedir?, ahora?): Promise<boolean>` (cierto si guardó algo).
- [x] Pruebas: sin red, feed vacío, 6 horas, miniaturas y los puntos 2 a 5 del foco.

### T4 · Pantalla
`components/aprende.tsx`, `app/(tabs)/aprende.tsx`, `lib/fechas.ts` (`fechaConAnio`).
- [x] Navegador con capturas: con episodios, sin internet con lista guardada, sin nada descargado; el toque abre el enlace.
