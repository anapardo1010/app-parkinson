# Spec 020 — Aprende: el podcast y fuentes confiables

Estado: **implementado (en PR), falta probar en Android** · Ola 2 · Depende de: 005c · Paralelo con: 022, 014, 002

Hoy Aprende muestra contenido ficticio y, al tocarlo, dice "Contenido de ejemplo". La 1.0 empieza con el podcast
**Resignificando el Parkinson MX** (https://www.youtube.com/@resignificandoelparkinsonmx), que publica episodios
cada semana.

## Qué debe hacer

1. **Tarjeta del podcast** arriba: nombre, una línea de qué es, y **"Ver el canal"** (abre YouTube).
2. **Episodios recientes** leídos del feed público del canal, sin llave de Google ni costo:
   `https://www.youtube.com/feeds/videos.xml?channel_id=UCHXudmvU6djvgN0ZvgCqgHg`
   - Cada episodio: miniatura, título completo (sin cortar), fecha en texto ("15 de enero de 2027").
   - Un toque abre el episodio en la app de YouTube (o el navegador si no está).
   - Los últimos 10; "Ver todos en YouTube" al final.
3. **Sin internet:** la última lista descargada se guarda en el celular (título, fecha, enlace y miniatura) y se
   muestra con "Actualizado el …". Si nunca se descargó: "Conéctese a internet para ver los episodios."
4. **Cuándo se actualiza:** al abrir Aprende, como mucho una vez cada 6 horas. Nunca bloquea la pantalla: primero
   muestra lo guardado.
5. **Fuentes como datos:** el podcast es un renglón de `contenido` (tipo `fuente`, con su id de canal) y no está
   escrito en el código; así se agregan otros canales o sitios después sin programar. Revisar si hace falta una
   columna nueva (p. ej. `feed_url`) o basta con `enlace`; si hace falta, migración con el siguiente número libre.
6. **Quitar el contenido ficticio** (videos, artículos y "novedades" de la demo) con `eliminado_en`. Los filtros de
   arriba se quedan solo si hay más de un tipo de contenido real; si no, se quitan.
7. **El directorio** sigue accesible desde Aprende (spec 014).
8. **Privacidad:** leer el feed no envía datos de la persona. No incrustar el reproductor de YouTube dentro de la app
   (cookies y rastreo): se abre fuera.
9. **Aviso:** bajo la tarjeta, en texto pequeño: "Contenido informativo. No sustituye a su médico."

## Pruebas

- [x] Con un feed de ejemplo guardado en las pruebas (no la red), se leen título, fecha, enlace y miniatura;
      acentos y caracteres especiales se ven bien.
- [x] Feed que falla o viene vacío: se muestra lo guardado, sin error en pantalla.
- [x] Modo avión: se ven los últimos episodios descargados.
- [x] El toque abre el enlace correcto.
- [ ] En el Android, con internet: aparecen los episodios reales del canal.
- [x] `npm run typecheck`, `npm run lint` y `npm test` pasan.

## Fuera de alcance

Reproducir dentro de la app, descargar episodios, otros canales (quedan como datos para después), contenido escrito
propio del equipo.
