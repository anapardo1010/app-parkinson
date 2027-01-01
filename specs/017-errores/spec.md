# Spec 017 — Errores y monitoreo

Estado: **pendiente** · Ola 3 · Depende de: 005c · Paralelo con: 016, 021, 018

En el piloto no estaremos junto a las personas: si la app falla en su celular, hoy nadie se entera.

## Decisión de proveedor (la sesión la documenta)

**Propuesta: guardar los reportes en el propio Supabase** (tabla `error_app`), no en un servicio externo.
Razones: Supabase ya es encargado en el aviso de privacidad; Sentry prohíbe en su contrato recibir datos de salud
(`docs/legal/investigacion.md`, tabla de encargados) y agregaría un proveedor más al aviso. Si la sesión encuentra
una razón fuerte para Sentry, la expone en el PR sin implementarlo.

## Qué debe hacer

1. **Capturar** errores no atrapados de JavaScript, promesas rechazadas sin manejar, fallas de pantalla (límite de
   error de React con una pantalla amable: "Algo salió mal. Sus datos están guardados." y botón "Volver a Hoy") y
   errores de sincronización que no sean de red.
2. **Qué se manda, y nada más:** mensaje del error, pila de llamadas (solo nombres de archivo y línea), pantalla
   en la que estaba (nombre de la ruta, **sin** parámetros), versión de la app, modelo y versión de Android, fecha.
   **Nunca:** nombres, correos, ids de paciente, textos que escribió la persona, nombres de medicamentos, valores de
   cuestionarios ni parámetros de URL. Un filtro central limpia cada reporte antes de guardarlo, con pruebas.
3. **Sin internet:** los reportes se guardan en el celular (como máximo 50) y suben con la sincronización. Antes de
   iniciar sesión se guardan y se mandan después.
4. **En la nube:** `error_app` solo se puede **insertar** con sesión; nadie la lee desde la app. El equipo la
   consulta en el panel (documentar una consulta útil en `supabase/README.md`: errores por versión y por pantalla
   de la última semana). Se conservan 90 días; una tarea programada marca los viejos con `eliminado_en`.
5. **Límite:** el mismo error no se manda más de una vez por hora por celular.

## Pruebas

- [ ] El filtro quita correos, UUID, números largos y textos entre comillas de mensajes y pilas de ejemplo.
- [ ] Un error en una pantalla muestra la pantalla amable y se guarda un reporte.
- [ ] Sin internet, se guarda y sube al reconectar; nunca más de 50.
- [ ] La app no puede leer `error_app` (prueba de permisos).
- [ ] `npm run typecheck`, `npm run lint`, `npm test` y `supabase test db` pasan.

## Fuera de alcance

Métricas de uso o analítica (no se recogen), cierres nativos del sistema (se evalúan para tiendas).
