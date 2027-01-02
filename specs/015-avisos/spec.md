# Spec 015 — Avisos reales al acompañante

Estado: **implementado** (falta la prueba real con dos Android) · Ola 2 · Depende de: 005c, 018a · Paralelo con: 014, 020

Hoy, al registrar un *off*, la app crea un `aviso_acompanante` para cada acompañante que la persona eligió
(`vinculo_acompanante.avisar_off`). Ese aviso sube a la nube, pero **el celular del acompañante no suena**: solo lo
ve si abre la app. Este spec hace que le llegue una notificación.

## Qué debe hacer

1. **Registrar el celular.** Al entrar (y al conceder permiso de notificaciones), la app obtiene su token de Expo
   Push y lo guarda en una tabla nueva `dispositivo` (usuario, token, plataforma, última vez visto). Al cerrar sesión
   se desactiva. Un usuario puede tener varios celulares.
2. **Enviar.** Cuando llega a la nube un `aviso_acompanante` nuevo, el servidor manda la notificación a los
   celulares activos de ese acompañante por el servicio de Expo Push. Propuesta: función de Supabase (Edge
   Function) llamada por un disparador o webhook de la base. La sesión elige y documenta; todo como migración y
   código en el repositorio, desplegado después del PR.
3. **Qué dice** (se ve en la pantalla bloqueada):
   - Título "Tulipán"; texto "María le mandó un aviso. Esté al pendiente." (nombre preferido de la persona). Cambiado
     por la coordinadora el 1 de enero de 2027: no decir que la persona necesita ayuda. Dentro de la app: "María
     registró que está en off".
   - **Nunca** el nombre de un medicamento, la palabra "Parkinson" ni "off".
   - Sonido propio del canal de avisos (018a), distinto del de los recordatorios.
   - Tocar abre la app en el aviso, con opción de **llamar** a la persona y **"Ya lo vi"** (marca `visto_en`).
4. **Si la persona deshace el *off*** antes de que se envíe, no se manda; si ya se envió, no se manda otro.
5. **Sin internet:** si la persona registra el *off* sin conexión, el aviso sale cuando su celular sincronice.
   Decírselo en pantalla: "Su acompañante recibirá el aviso cuando haya internet."
6. **Límites:** como mucho un aviso por persona cada 10 minutos (otro *off* en ese lapso no vuelve a sonar).
7. **Fallas:** tokens que Expo reporta inválidos se desactivan. Lo enviado y su resultado se anotan sin datos de
   salud (id del aviso, fecha, resultado).

## Lo que hace la coordinadora (la sesión le da los pasos exactos)

- Crear un proyecto de **Firebase** gratuito y subir su credencial de FCM a EAS (Android necesita FCM para
  notificaciones push). La credencial **nunca** va en el repositorio.
- Desplegar la función de Supabase y aplicar la migración después del PR.
- Generar un APK nuevo (cambia la configuración nativa).

## Privacidad (anotar para el 013 fase B)

El token del celular y el texto del aviso pasan por **Expo** (y Google, por FCM). El aviso de privacidad integral
debe nombrarlos como encargados. Anotarlo en el PR; no editar `docs/legal/`.

## Pruebas

- [x] La función de envío, con el servicio de Expo simulado: manda a los celulares activos del acompañante elegido
      y a nadie más (ni a un acompañante con `avisar_off` apagado, ni a uno retirado, ni a una cuenta bloqueada).
- [x] El texto no contiene "Parkinson", "off" ni nombres de medicamentos.
- [x] Deshacer antes del envío no manda nada; dos *off* en 10 minutos mandan uno.
- [ ] Prueba real con dos Android (el de la coordinadora y otro del equipo): llega con el celular bloqueado.
- [x] `npm run typecheck`, `npm run lint`, `npm test` y `supabase test db` pasan.

## Fuera de alcance

Avisos por SMS o WhatsApp, avisos al médico, avisos por otros eventos (dosis omitidas).

## Cómo quedó (1 de enero de 2027)

Plan: `plan.md`. Despliegue y pasos de la coordinadora: `supabase/README.md`, sección "Avisos al acompañante".

- Envío: disparador → bandeja `envio_aviso` → `pg_cron` cada 15 s → Edge Function `enviar-avisos` → Expo Push.
- Espera de **1 minuto** desde que el aviso llega al servidor antes de mandarlo, para que "Lo registré por error" alcance
  (decidido con la coordinadora; provisional).
- Provisionales de la sesión: un aviso que llega con más de 12 horas de atraso ya no suena; Expo lo guarda 2 horas si el
  celular está apagado; sonido propio `assets/sonidos/apoyo.wav` (generado, se puede cambiar).
- "Llamar": la persona escribe su teléfono en Perfil → Su teléfono (opcional; decidido con la coordinadora). Sin teléfono,
  el botón abre el marcador vacío.
- Canal de Android nuevo, `avisos-apoyo` ("Avisos de su familiar"): un canal ya creado no puede cambiar de sonido.
