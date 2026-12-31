# Spec 013 — Plan de la fase A (investigación y documentos)

> **Para agentes:** usar superpowers:executing-plans. Los pasos usan casillas (`- [ ]`).

**Meta:** dejar en `docs/legal/` la investigación de la ley vigente y los seis documentos provisionales, listos para que los revise un abogado.

**Arquitectura:** `investigacion.md` es la fuente: cada requisito lleva su artículo. Los documentos para la persona salen de ahí y no citan
artículos en el texto. Lo que no se puede resolver sin abogado va a `revision-abogado.md` con una duda concreta.

**Tecnología:** Markdown. No se toca `src/`.

**Spec:** `specs/013-legal/spec.md` (solo fase A; la fase B tendrá su propio plan después de 005c)

## Restricciones globales

- Español de México, "usted", frases cortas. El simplificado, sin jerga legal.
- Cada documento abre con versión, fecha y **"Provisional: pendiente de revisión legal"**.
- Responsable provisional: Araliz López Pintor. Lo que falta va como `[PENDIENTE: …]` y se lista en `revision-abogado.md`.
- Fuentes primarias: diputados.gob.mx y DOF. Lo que no se pudo confirmar se dice.
- Uso e investigación son consentimientos separados. Borrado nunca físico: bloqueo y anonimización.

## Decisiones tomadas al investigar

| Tema | Decisión provisional | Por qué |
| --- | --- | --- |
| Reglamento | Citar el de 2011 en lo que no contradiga la ley de 2025 | No se encontró uno nuevo; Diputados lo sigue listando |
| Contenido del aviso | Ley art. 15 **más** los elementos del Reglamento de 2011 y los Lineamientos de 2013 | Cubre las dos lecturas posibles |
| Plazo de bloqueo | 5 años | La ley remite a la prescripción y no da un número; lo confirma el abogado |
| Palabra "anónimo" | No se usa para la exportación con código | Mientras exista la llave, es un seudónimo |

## Puntos de riesgo

1. El aviso promete algo que la app no hace → lista de "promesas que la app debe cumplir" en `investigacion.md`.
2. El simplificado omite un elemento del art. 16-II (fracciones I a IV del art. 15 y el sitio del integral) → tabla de verificación.
3. Citar la numeración de la ley de 2010 → comprobar cada artículo contra el texto descargado.
4. Un dato que la app guarda no aparece en el aviso → contrastar con `src/data/esquema/`.
5. Un `[PENDIENTE]` no listado para el abogado → comprobación automática.

### Tarea 1: Investigación

**Archivo:** crear `docs/legal/investigacion.md`

- [x] Leer la ley, el Reglamento, los Lineamientos y las normas de investigación en salud desde su fuente oficial.
- [x] Escribir los nueve temas del spec, con artículo en cada requisito, y la política de cancelación.
- [x] Agregar encargados, promesas que la app debe cumplir y fuentes con fecha de consulta.

### Tarea 2: Documentos para la persona

**Archivos:** crear `docs/legal/{aviso-privacidad-integral,aviso-privacidad-simplificado,consentimiento-uso,consentimiento-investigacion,terminos-de-uso}.md`

- [x] Integral, con la tabla de verificación al final.
- [x] Simplificado, consentimientos y términos.

### Tarea 3: Revisión del abogado

**Archivo:** crear `docs/legal/revision-abogado.md`

- [x] Datos pendientes del responsable y dudas concretas, con lo que se propuso y qué cambia según la respuesta.

### Tarea 4: Verificación y cierre

- [x] Comprobar encabezados, artículos citados, enlaces locales y que cada `[PENDIENTE]` esté listado.
- [x] `npm run typecheck`, `npm run lint`, `npm test`.
- [x] Revisión con `superpowers:requesting-code-review`; corregir.
- [x] Marcar criterios de la fase A en `spec.md` y el tablero; commit, push y PR.
