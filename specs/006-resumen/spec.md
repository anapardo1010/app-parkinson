# Spec 006 — Resumen para la consulta

Estado: **implementado** (falta girar el celular) · Ola 2 · Depende de: 002 (y 022 para separar medicamentos) · Paralelo con: 014, 020, 015

Una pantalla para **enseñarle al médico** en la consulta cómo le ha ido a la persona, sin que la app interprete nada.

## Qué debe hacer

1. **Dónde:** botón "Resumen para mi consulta" en Evolución, y un atajo en la tarjeta de la próxima cita de Hoy
   el día de la cita.
2. **Periodo:** desde la última cita registrada hasta hoy (o los últimos 30 días si no hay). Se puede cambiar:
   "Últimos 7 días", "Últimos 30 días", "Desde mi última cita".
3. **Qué muestra,** en este orden y en frases cortas con números:
   - **Tratamiento actual:** medicamentos con dosis y horas ("Levodopa/Carbidopa 100/25 mg · 8:00, 14:00, 20:00").
     Los de Parkinson primero y luego "Otros medicamentos" (022).
   - **Tomas:** cuántas se tomaron de las programadas ("Tomó 52 de 56 dosis") y cuántas a tiempo (dentro de 30
     minutos). Por medicamento si hay más de uno.
   - **Momentos *off*:** cuántos, a qué horas del día suelen pasar y cuánto después de la última toma (el cálculo
     de `src/features/off/patron.ts`), en texto: "La mayoría, entre 3 y 4 horas después de una toma."
   - **Ánimo:** el diario como "días buenos / regulares / difíciles", y la fecha de los cuestionarios contestados
     (GDS-15 y PAS) **con su puntaje y el rango de la escala** ("GDS-15: 6 de 15, el 10 de enero"), porque es
     para el médico. Sin palabras como "depresión".
   - **Notas para el médico:** las dudas que la persona quiera preguntar. Un campo de texto opcional en la misma
     pantalla, guardado con la cita.
4. **Sin interpretaciones:** ningún "va mejor", "está mal" ni colores de semáforo. Los números se muestran con su
   contexto. Si hay pocos datos: "Hay pocos registros en este periodo."
5. **Para leer en el consultorio:** pantalla limpia, letra grande, se puede girar el celular
   (**pendiente**: por decisión del 1 de enero de 2027, la app sigue solo en vertical; ver plan.md). Sin datos de otras
   personas ni de acompañantes (solo "12 tomas las registró un acompañante").
6. **Compartir:** "Enviar como PDF" (se arma en el celular, sin internet) para mandarlo por WhatsApp o correo, con
   una confirmación: "Este documento tiene datos de su salud. Compártalo solo con su médico." El PDF no guarda copia
   en la nube.
7. **Permisos:** la persona con Parkinson y los acompañantes que pueden verla (todo pasa por `exigir(…'ver')`).

## Pruebas

- [x] Con datos conocidos: tomas, puntualidad, patrón de *off* y ánimo dan los números esperados.
- [x] Cambiar el periodo cambia los números.
- [x] Ningún texto contiene palabras de interpretación (lista en la prueba).
- [x] Un acompañante de solo ver puede abrirlo; alguien sin vínculo, no.
- [x] El PDF se genera sin internet y contiene lo mismo que la pantalla.
- [x] `npm run typecheck`, `npm run lint` y `npm test` pasan.

Pruebas: `tests/resumen.test.ts` (datos, cálculo y PDF) y `supabase/tests/13_notas_consulta.test.sql`.
Las notas para el médico van en la tabla `nota_consulta` (solo se agregan; migración 0009). El PDF se borra del celular al
terminar de compartir.

## Fuera de alcance

Enviar el resumen directo al médico, acceso del médico a la app, recomendaciones.
