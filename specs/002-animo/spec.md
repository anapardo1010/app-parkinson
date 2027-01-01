# Spec 002 — Ánimo: diario, GDS-15 y PAS

Estado: **implementado** (provisional: falta que un especialista revise textos y cortes; falta aplicar la migración 0007 y probar en Android) · Ola 2 · Depende de: 005c · Paralelo con: 014, 020 (no con 022 al mismo tiempo si los dos
cambian el esquema local; ver `docs/agentes.md` §3)

Decisión del equipo (dic 2026): el neurólogo y el psicólogo no participan por ahora. Se usan instrumentos
publicados y validados: **GDS-15 cada mes** y **PAS cada dos semanas**, visibles. WOQ-19 y cuidadores van en el 003,
ocultos.

## Lo que ya existe

- Diario de ánimo de un toque en Hoy (`animo-diario`, escala 1 a 5, marcado provisional) y su tendencia en Evolución.
- Cuestionarios como datos en `src/config/cuestionarios/*.json` y la pantalla `src/app/cuestionario/[codigo].tsx`.
- `puntajeSimple` suma respuestas; no maneja preguntas inversas ni cortes.

## Qué debe hacer

1. **GDS-15 (Escala de Depresión Geriátrica, 15 preguntas de sí o no).**
   - Texto: la versión en español de México validada (buscar la validación mexicana y la traducción publicada;
     la página de Stanford del autor ofrece traducciones). **Copiar el texto tal cual de la fuente**; no
     redactar preguntas propias. Cita completa en el JSON.
   - Dominio público según su autor: anotarlo en `licencia`.
   - Puntaje: 1 punto por respuesta que indica síntoma (hay preguntas en las que "sí" suma y otras en las que
     suma "no"); total 0 a 15.
2. **PAS (Parkinson Anxiety Scale, 12 preguntas, 3 partes).**
   - Texto: versión en español publicada. Si no hay una validada en español, **no se traduce por cuenta propia**:
     se deja el JSON preparado, oculto (`activo: false`) y se anota en el PR.
   - Licencia: uso gratuito no comercial citando a los autores (confirmar en la página de la Universidad de
     Maastricht y anotarlo en `licencia`).
   - Puntaje: suma de los ítems (0 a 4 cada uno) según el artículo original.
3. **Cortes y mensaje.** Usar el punto de corte publicado para cada escala (con cita en el JSON) y marcarlo
   **provisional**. Por encima del corte, la app **no diagnostica** ni usa palabras como "depresión" o
   "ansiedad": muestra "Gracias por contestar. Algunas de sus respuestas son importantes. Le sugerimos comentarlas
   con su médico en su próxima consulta." Por debajo: "Gracias por contestar." Nunca se muestra el número como
   calificación.
4. **Cada cuánto.** Una tarjeta en Hoy cuando toca ("Tiene un cuestionario de 5 minutos"), que se puede posponer
   un día. GDS-15: si pasaron 30 días del último; PAS: 14 días. La primera vez, no el día del registro: al
   tercer día de uso.
5. **Quién contesta.** Los dos son autoinformes: **solo la persona con Parkinson**. Un acompañante puede leerle las
   preguntas en voz alta, pero no contestar por ella: la pantalla lo dice al inicio, y el acompañante no ve la
   tarjeta como pendiente suya. `quien_responde = 'paciente'`.
6. **Pantalla del cuestionario** (revisar la actual): una pregunta por pantalla, texto de 20 px o más, botones
   de respuesta de 56 px del mismo tamaño y ninguno elegido de antemano, "Atrás" para corregir, avance en texto
   ("Pregunta 4 de 15"). Se puede salir y continuar después (queda a medias en el celular, no en la nube).
7. **Diario de un toque:** se queda como está. Revisar que sus etiquetas no parezcan clínicas y que siga marcado
   como registro personal sin valor diagnóstico.
8. **Línea de ayuda.** Al final del GDS-15, siempre (no según el puntaje), un renglón discreto: "Si se siente muy
   triste o sin ganas de vivir, hable hoy con alguien. Línea de la Vida: 800 911 2000, gratis, las 24 horas."
   **Confirmar el número en fuente oficial** (gob.mx) antes de usarlo.
9. **Evolución y resumen (006):** fecha y resultado de la última aplicación de cada escala, en texto ("Contestó el
   cuestionario de ánimo el 3 de enero"), sin puntaje ni interpretación en Evolución. El 006 decide cómo se lo
   muestra al médico.

## Datos

- JSON nuevos en `src/config/cuestionarios/` (`gds-15.json`, `pas.json`), con preguntas marcadas como inversas y
  los cortes. Extender el formato si hace falta (documentarlo en `src/features/cuestionarios/definicion.ts`).
- Instrumentos en la semilla local **y** en una migración de Supabase (siguiente número libre), igual que el 0004.
- El puntaje se calcula en el celular y se guarda en `aplicacion.puntaje`; las respuestas en `respuesta`.
- Los avisos de "toca contestar" son locales (sin internet).

## Pruebas

- [x] Puntaje del GDS-15 con respuestas conocidas (incluidas las inversas) coincide con el cálculo manual.
- [x] Puntaje del PAS por partes y total.
- [x] Por encima del corte sale la sugerencia; por debajo, solo "Gracias". Ningún texto dice "depresión".
- [x] La tarjeta aparece a los 30 y 14 días, no antes; posponer la mueve un día.
- [x] Un acompañante no puede contestar por la persona.
- [x] Salir a la mitad y volver conserva las respuestas.
- [x] Sin internet: contestar y ver subir al reconectar.
- [x] `npm run typecheck`, `npm run lint`, `npm test` y `supabase test db` pasan.

**Al implementarlo** (detalle en `plan.md` y `fuentes.md`): el texto validado en México del GDS-15 no está publicado, así que se usa la
traducción de la página del autor; sale como máximo un cuestionario por día; lo que queda a medias vale 7 días.

## Fuera de alcance

Alertas a terceros por puntaje alto (no hay protocolo clínico), otras escalas, interpretación clínica.
