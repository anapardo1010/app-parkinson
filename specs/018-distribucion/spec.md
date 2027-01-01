# Spec 018 — Distribución al equipo y actualizaciones

Estado: **pendiente** · Ola 4 · Depende de: 018a (hecho) y, para repartir, de la ola 3

El 018a dejó un APK que la coordinadora instala y prueba. Este spec lo convierte en algo que **el equipo** instala
con un enlace y que **se actualiza solo**.

## Qué debe hacer

1. **Actualizaciones por internet (EAS Update):** canal `piloto` ligado al perfil de compilación del piloto. Los
   cambios de pantallas, textos y lógica llegan solos al abrir la app; la persona no reinstala. Revisar en la
   documentación de Expo SDK 58 la política de `runtimeVersion` para que una actualización **nunca** llegue a un APK
   con código nativo distinto.
2. **Cuándo hace falta un APK nuevo** (cambio de librería nativa, permisos, ícono): documentarlo en
   `docs/agentes.md` como regla para las sesiones ("si tu PR agrega una dependencia nativa, dilo en el PR: requiere
   APK nuevo").
3. **Versión mínima compatible con la nube:** una migración puede dejar a versiones viejas sin sincronizar (pasó con
   0005–0008). Tabla pública de solo lectura `version_minima` (o una fila de configuración) que la app consulta al
   sincronizar; si su versión es menor: "Hay una versión nueva de Tulipán. Actualícela para seguir guardando sus
   datos en la nube." con el enlace de instalación. Los datos siguen guardándose en el celular.
4. **Versión visible:** Acerca de muestra versión y número de actualización (ya muestra la versión; agregar la de
   EAS Update).
5. **Perfil `piloto` en `eas.json`** (APK, distribución interna, variables del entorno `piloto` con la llave
   publicable). El perfil `preview` queda para pruebas de la coordinadora.
6. **Guía para el equipo** (`docs/instalar-apk.md`, ya empezada en 018a): instalar, permitir notificaciones y
   alarmas, qué hacer si no suenan, cómo actualizar, a quién avisar si algo falla. Lenguaje sencillo, con capturas
   sin datos reales. Versión imprimible de una hoja.
7. **Orden para publicar un cambio** (en `docs/agentes.md`): merge → migraciones al proyecto real → EAS Update (o APK
   nuevo) → avisar al equipo. Nunca al revés.
8. **Firma:** confirmar que la llave de firma vive en EAS y anotar en `supabase/README.md` (o un documento de
   operación) que nunca se borra: la Play Store la necesitará.

## Pruebas

- [ ] Una actualización de prueba publicada en el canal `piloto` llega a un APK instalado al reabrir la app.
- [ ] Con `version_minima` por encima de la instalada, la app avisa y sigue guardando en el celular.
- [ ] La guía la sigue alguien del equipo que no ha instalado la app, sin ayuda (anotar qué le costó).
- [ ] `npm run typecheck`, `npm run lint`, `npm test` y `supabase test db` pasan.

## Fuera de alcance

Play Store, App Store, iOS (después del piloto).
