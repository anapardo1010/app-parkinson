# Spec 003 — Síntomas: WOQ-19 y cuidadores (preparados, ocultos)

Estado: **pendiente** · Ola 2 · Depende de: 002 (usa su formato de cuestionarios)

Decisión del equipo: el WOQ-19 (fin de efecto del medicamento) y un cuestionario para cuidadores quedan
**preparados en el código pero ocultos** hasta tener permiso de uso y la decisión de los especialistas.

## Qué debe hacer

1. **WOQ-19** en `src/config/cuestionarios/woq-19.json` con `activo: false`:
   - Texto de una versión en español publicada (hay estudios en pacientes mexicanos); cita completa.
   - Licencia: **pendiente** (el permiso de uso está en la lista de pendientes del plan). Sin permiso, no se muestra.
   - Puntaje según el artículo original (síntomas presentes y si mejoran con la siguiente dosis).
2. **Cuidadores:** un JSON de ejemplo con `activo: false`, `provisional: true` y la nota "Lo elige el equipo". Sin
   texto de un instrumento con licencia (Zarit requiere licencia: no usarlo).
3. **Bandera:** los instrumentos con `activo: false` no aparecen en Hoy, Evolución ni en el resumen, y una prueba
   lo cubre. Encenderlos es cambiar esa bandera (y la semilla y la migración).
4. **`sintomas-semanal`** (ejemplo provisional actual): ocultarlo también, para que en el piloto no aparezca un
   cuestionario inventado. Anotarlo en el PR.

## Datos

Los mismos lugares que el 002 (semilla local y migración de Supabase, siguiente número libre).

## Pruebas

- [ ] Con `activo: false`, WOQ-19, cuidadores y `sintomas-semanal` no aparecen en ninguna pantalla.
- [ ] Con `activo: true` (solo en la prueba), el WOQ-19 calcula su puntaje correctamente.
- [ ] `npm run typecheck`, `npm run lint`, `npm test` y `supabase test db` pasan.
