# Spec 002 — Ánimo: GDS-15 y PAS · Plan de implementación

> **Para agentes:** usar superpowers:executing-plans. Los pasos usan casillas. Prueba que falla → código → prueba que
> pasa → commit.

**Meta:** dos cuestionarios publicados, contestados solo por la persona con Parkinson, sin diagnóstico ni número a la vista.

**Arquitectura:** los cuestionarios siguen siendo JSON; el formato gana partes, preguntas inversas y corte. Un módulo puro
decide puntaje, mensaje y cuándo toca. Lo que está a medias y lo pospuesto viven en una tabla que solo existe en el celular.

**Tecnología:** SQLite, Supabase (Postgres, pgTAP), Expo Router. **Spec:** `specs/002-animo/spec.md`. **Fuentes:** `fuentes.md`.

## Decisiones (van en el PR)

1. **Texto del GDS-15:** traducción de la página de Stanford (Velasquez, El Salvador). La validación mexicana (Acosta 2021)
   no publica su texto, y el cuadro del IMSS cambia la pregunta 12 del original. Provisional.
2. **Texto de la PAS:** versión oficial "Spanish for USA" de la Universidad de Maastricht. Visible.
3. **Cortes:** GDS-15 más de 5 (6 o más); PAS 14 o más. Provisionales.
4. **Los puntos van en la opción:** en una pregunta inversa, "No" vale 1. La suma simple da el puntaje aquí y en la nube.
5. **La nube también exige que conteste la persona** (política de `aplicacion`), no solo la app.
6. **Sin palabras clínicas a la vista:** los nombres son "Cuestionario de ánimo" y "Cuestionario de preocupaciones".
7. **Un cuestionario por día como máximo**, primero el GDS-15; posponer uno también hace esperar al otro. Día del registro = día 1; la primera vez es el día 3.
8. **Lo que quedó a medias vale 7 días**: las preguntas son sobre la última semana o las últimas cuatro.

## Restricciones globales

- Texto de 16 px o más, preguntas de 20 o más, botones de 56, estado con ícono y texto, "usted".
- Nada a la vista dice "depresión" ni "ansiedad"; nunca se muestra el puntaje.
- Supabase: instancia aparte (`tulipan002`, puertos 573xx) desde una copia temporal.

## Foco de revisión

1. Contestar en un celular y abrir la app en otro: la tarjeta no vuelve a salir (T3).
2. Celular ya instalado (versión 11 o anterior): aparecen los cuestionarios y la tabla nueva sin perder datos (T2).
3. Cerrar sesión con un cuestionario a medias: no queda en el celular (T2).
4. Tocar dos veces "Guardar": una sola aplicación (T4).
5. Retomar en otro día algo muy viejo: empieza de nuevo (T3).

## Tareas

### T1 · Formato, textos y puntaje
Archivos: `src/config/cuestionarios/{gds-15,pas}.json`, `src/features/cuestionarios/definicion.ts`, `resultado.ts`, `src/data/semilla/instrumentos.ts`; `tests/cuestionarios.test.ts`.
- `InstrumentoConfig` + `partes?`, `corte?`, `cadaDias?`, `fuente?`, `cita?`; `PreguntaConfig` + `parte?`, `inversa?`.
- `opcionesDePregunta(inst, p): OpcionConfig[]` · `puntajePorPartes(inst, valores): { total, partes }` · `mensajeFinal(inst, puntaje): string`
- [x] Pruebas: GDS todo "Sí" = 10 y todo "No" = 5; PAS por partes (20, 16, 12) y total 48; 5/6 y 13/14 cambian el mensaje; sin palabras prohibidas.

### T2 · Base local versión 12 y migración 0008
Archivos: `esquema/versiones.ts`, `esquema/index.ts`, `repositorio/arranque.ts`, `vaciado.ts`; `supabase/migrations/0008_cuestionarios_animo.sql`, `supabase/tests/06`, `12_cuestionarios.test.sql`.
- Tabla local `cuestionario_en_curso (usuario_id, paciente_id, instrumento_id, indice, respuestas, empezado_en, pospuesto_hasta)`.
- [x] Pruebas: de la 11 a la 12; vaciar la quita; la migración da las mismas preguntas y opciones que los JSON; pgTAP: el acompañante no puede, la persona sí.

### T3 · Repositorio
Archivos: `repositorio/cuestionarios.ts`, `repositorio/enCurso.ts`.
- `guardarAplicacion` rechaza a quien no es la persona si `quien_responde = 'paciente'`, y vacía lo que estaba a medias.
- `leerEnCurso` · `guardarEnCurso` · `cuestionarioPendiente(db, u, p, hoy): { codigo, aMedias } | null` · `posponerCuestionario(db, u, p, codigo, hasta | null)`
- [x] Pruebas: día 2 no, día 3 sí; 29/30 y 13/14 días; posponer y deshacer; acompañante no; a medias; 7 días; sin internet y subir.

### T4 · Pantallas
Archivos: `cuestionario/[codigo].tsx`, `components/cuestionario.tsx`, `(tabs)/hoy.tsx`, `(tabs)/evolucion.tsx`.
- [x] Inicio (quién contesta), preguntas, final con mensaje y línea de ayuda; tarjeta en Hoy; renglón en Evolución; nota del diario.
- [x] Navegador: recorrido completo, salir y volver, 360 px de ancho, sin errores en consola.

### T5 · Cierre
- [x] Integrar `main`, renumerar si hace falta, typecheck, lint, pruebas, pgTAP, integración, revisión, tablero y PR.
