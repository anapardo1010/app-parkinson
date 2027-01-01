# Specs

Cada funcionalidad tiene una carpeta `NNN-nombre/` con:

- `spec.md` — qué hace, para quién, reglas y criterios de aceptación.
- `plan.md` — cómo se implementa (opcional en specs pequeños).
- `tasks.md` — tareas pequeñas y verificables (opcional).

Todo spec respeta `docs/constitucion.md`.

Plan de la 1.0 y forma de trabajo: `docs/mvp-1.0.md` y `docs/agentes.md`.

## Tablero de la 1.0

| Ola | Spec | Estado | Depende de | Paralelo con |
| --- | --- | --- | --- | --- |
| 0 | 011 Preparación para agentes | Implementado (CI en el PR) | — | — |
| 0 | 012 Identidad (Tulipán) | Implementado | 011 | — |
| 1 | 005a Supabase: esquema y seguridad | ✅ Integrado y aplicado al proyecto real | 011 | 012, 013 fase A |
| 1 | 005b Registro con correo y fin de la demo | ✅ Integrado y probado en el proyecto real | 005a | 013 (investigación) |
| 1 | 005c Sin internet y sincronización | ✅ Integrado | 005b | 013 (investigación) |
| 1½ | 018a APK de prueba | ✅ Integrado · recordatorio probado en Samsung | 005c | — |
| 2 | 013 Legal (aviso de privacidad, ARCO) | **Fase A implementada** (falta revisión del abogado) · fase B: spec listo | Fase B: 005c | Fase A: todo · Fase B: 002, 003, 014, 006, 020 |
| 2 | 002 Ánimo (diario, GDS-15, PAS) | **Implementado (en PR)** (falta aplicar la migración 0008, que un especialista revise textos y cortes, y probar en Android) | 005c | 013, 014, 006, 020 |
| 2 | 003 Síntomas (WOQ y cuidadores, ocultos) | Spec listo | 002 | 013, 014, 006, 020 |
| 2 | 022 Medicamentos y especialidades propios | **Implementado** (falta aplicar la migración 0005 y probar en Android; catálogo provisional) | 005c | 013, 002, 014, 020 |
| 2 | 014 Directorio de Puebla | **Implementado (en PR)** (falta aplicar la migración 0006, verificar por teléfono y probar en Android) | 005c | 013, 002, 006, 020 |
| 2 | 015 Avisos reales al acompañante | Spec listo | 005c, 018a | 013, 014, 020 |
| 2 | 006 Resumen para consulta | Spec listo | 002, 022 | 013, 014, 020 |
| 2 | 020 Aprende (podcast) | **Implementado (en PR)** (falta aplicar la migración 0007 y probar en Android) | 005c | 013, 002, 014, 006 |
| 3 | 007 Exportación seudonimizada | Por escribir | ola 2 | 016a/b/c, 017, 021 |
| 3 | 021 Cancelación y anonimización | Por escribir | 005a, 013 | 007, 016 |
| 3 | 016a/b/c Diseño | Por escribir | ola 2 | entre sí, 007, 017 |
| 3 | 017 Errores y monitoreo | Por escribir | ola 2 | 007, 016 |
| 4 | 018 Distribución (APK) | Por escribir | ola 3 | — |
| 4 | 019 Piloto | Por escribir | 018 | — |

## Specs anteriores

| Spec | Estado |
| --- | --- |
| 001 Registro de dosis y adherencia | Implementado en la demo |
| 002 Ánimo diario | Provisional: lo definen neurólogo y psicólogo |
| 003 Síntomas y evolución | Provisional: lo define el neurólogo |
| 004 Acompañantes | Implementado en la demo (sin servidor) |
| 005 Inicio de sesión y sincronización con Supabase | Pendiente |
| 006 Reporte para el médico | Pendiente |
| 007 Exportación para investigación | Fase futura |
| 008 Primer uso | Implementado en la demo |
| 009 Estado off | Implementado en la demo (aviso simulado; patrón y ventana provisionales) |
| 010 Calma en un off: relajación y juegos | Implementado en la demo (tiempos de respiración provisionales) |
