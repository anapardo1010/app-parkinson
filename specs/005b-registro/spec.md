# Spec 005b — Registro con correo y fin de la demo

Estado: **implementado** (PR) · falta configurar el panel del proyecto real (`supabase/README.md`) · Ola 1 · Depende de: 005a · Bloquea: 005c

Parte de `docs/mvp-1.0.md`.

## Qué cambia para la persona

Hoy la app abre en un selector de la demo (María, Juan, Laura, Rosa). Después de este spec, la persona descarga
Tulipán, se registra con su correo y usa la app con sus propios datos. No hay contraseña.

## Flujos

**Primera vez — persona con Parkinson**
1. Bienvenida: "Tulipán · Parkinson día a día" → **Empezar** / **Ya tengo cuenta**. Cambiar la frase de abajo
   ("Le acompañamos en el seguimiento de su día a día") para que no repita "día a día" justo bajo el subtítulo.
2. ¿Quién va a usar la app? → **Tengo Parkinson** / **Acompaño a alguien**.
3. Correo → se envía un código de 6 dígitos → la persona lo escribe (teclado numérico grande; pegar el código
   también funciona; "Reenviar código" se habilita a los 60 s).
4. Aviso de privacidad simplificado y consentimiento de uso (pantalla actual de consentimiento hasta que llegue
   la fase B del 013). **Va después de confirmar el correo:** así el "Acepto" queda ligado a una cuenta
   verificada y se guarda con versión del documento, fecha y cuenta (013: `investigacion.md`, duda 2).
5. Primer uso (spec 008, ya existe): cuestionario inicial, medicamentos, citas — **sin datos prellenados**.
6. Hoy.

> Decisión de orden: el correo va **antes** de capturar datos de salud. Así cada registro nace ligado a su cuenta
> y no hay que mover datos de un usuario temporal a uno real. Lo que llena la persona sigue siendo lo primero que
> hace después de confirmar el correo.

**Primera vez — acompañante**
1–4 iguales (con su propio consentimiento de uso). 5. "Escriba el código que le compartió la persona" →
`canjear_invitacion` (005a). 6. Hoy de esa persona.

**Ya tengo cuenta (otro celular o reinstalación)**
Correo → código → Hoy. (Bajar los datos anteriores al celular es 005c; aquí basta con entrar.)

**Salir:** en Perfil, "Cerrar sesión" con confirmación. Borra la sesión del celular, no los datos de la nube.

## Qué debe hacer

1. **Cliente de Supabase** (`@supabase/supabase-js`) en `src/data/nube/cliente.ts`, con URL y llave pública de
   `EXPO_PUBLIC_SUPABASE_URL` y `EXPO_PUBLIC_SUPABASE_ANON_KEY`. La sesión se guarda de forma segura en el
   celular (revisar en la documentación de Expo SDK 58 el almacenamiento recomendado, p. ej. `expo-secure-store`).
2. **Auth por código:** `signInWithOtp({ email })` y `verifyOtp({ email, token, type: 'email' })`. Errores en
   lenguaje claro: código incorrecto, código vencido, demasiados intentos, sin internet.
3. **Sesión real** en `src/session/Sesion.tsx`: reemplaza `entrar(usuarioId)` de la demo por el usuario de
   Supabase Auth. Al crear la cuenta se crea su fila en `usuario` y, si es paciente, en `paciente`.
4. **Plantilla del correo** en español (asunto "Su código para entrar a Tulipán", el código grande, aviso de que
   vence y de que nadie del equipo se lo pedirá). Guardarla en `supabase/plantillas/` y documentar cómo se carga.
5. **Envío de correos (SMTP):** documentar en `supabase/README.md` la configuración elegida (ver Pendiente).
6. **Quitar la demo de la app:**
   - `src/app/entrar.tsx` (selector), `usuariosDemo`, `reiniciarDemo`, el bloque "Demo" de Perfil.
   - Textos "demo"/"demostración" en bienvenida, `unirse.tsx`, `off.tsx`, `medicamento/nuevo.tsx`,
     `cita/nueva.tsx`, `components/off.tsx`; formularios **sin** prellenar.
   - "En esta demo, el aviso se ve al entrar como esa persona" se quita (los avisos reales llegan en 015).
   - Las personas ficticias de `src/data/semilla/demo.ts` siguen existiendo **solo para pruebas**: la app ya no
     las siembra al abrir.
7. **Base local:** una base nueva sin personas ficticias. Al iniciar sesión se prepara para ese usuario. Versión
   nueva de `PRAGMA user_version` que deja de sembrar la demo en bases existentes.

## Reglas

| Regla | Valor |
| --- | --- |
| Contraseñas | Ninguna |
| Código | 6 dígitos, vence según la configuración de Supabase (máx. 1 hora), reenvío cada 60 s |
| Accesibilidad | Campo de código de 56 px de alto, dígitos de 28 px o más; nada de arrastrar; mensajes con texto e ícono |
| Privacidad | El correo no aparece en notificaciones; la llave `service_role` nunca en la app |
| Sin internet | Si no hay conexión al registrarse, se explica que el registro necesita internet una sola vez |

## Criterios de aceptación

- [x] Una persona nueva completa registro → primer uso → Hoy sin ver nada de la demo.
- [x] Un acompañante se registra y se une con un código real de invitación.
- [x] "Ya tengo cuenta" funciona en otro dispositivo o navegador con el mismo correo.
- [x] Código incorrecto, vencido y sin internet muestran mensajes claros (pruebas con el cliente simulado).
- [x] `grep -ri "demo" src/app src/components` no encuentra textos visibles para el usuario.
- [x] `npm run typecheck`, `npm run lint`, `npm test` pasan; capturas de cada pantalla del registro en el PR.

**Probado en el proyecto real el 31 de diciembre de 2026** (registro completo con correo de la coordinadora).

## Llave de la app

Usar la **llave publicable** (`sb_publishable_…`, Project Settings → API Keys); las llaves "legacy" (anon) se
retiran a inicios de 2027. Va en `.env.local` como `EXPO_PUBLIC_SUPABASE_ANON_KEY` (nombre de `.env.example`;
se puede renombrar a `EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY` si se actualizan `.env.example` y la documentación).
Las migraciones del 005a ya están aplicadas en el proyecto "tulipan" (31 de diciembre de 2026).

## Configuración de acceso en el proyecto real

`supabase/config.jsonc` (005a) solo aplica a la base local. En el panel del proyecto "tulipan"
(Authentication) dejar: código de 6 dígitos que vence en **10 minutos**, reenvío como mínimo cada **60 s**,
registro con correo activado, ingreso anónimo desactivado, y la plantilla del correo **en español** con trato de
"usted" ("Su código para entrar a Tulipán es 123456. Vence en 10 minutos. Si usted no lo pidió, ignore este
correo."). Documentarlo en `supabase/README.md` y reflejarlo en `config.jsonc` para que local y real coincidan.

## Envío de correos (decidido por etapas)

| Etapa | Remitente | Cómo |
| --- | --- | --- |
| Desarrollo (ahora) | Correo integrado de Supabase | Nada que configurar; pocos correos por hora, suficiente para probar |
| Piloto | Gmail de la app (p. ej. `tulipan.app@gmail.com`); **decidido:** correo personal de la coordinadora mientras el piloto sea de 3 personas; el Gmail de la app se crea antes de ampliarlo (la carpeta de Enviados guardaría correos y códigos de participantes) | SMTP de Gmail con contraseña de aplicación, configurado en el panel de Supabase (Authentication → SMTP) |
| Tiendas | Dominio propio con Resend | Verificar el dominio en Resend y cambiar el SMTP en Supabase |

Cambiar de etapa es **solo configuración del panel**: el código de la app no cambia. Documentar en
`supabase/README.md` los pasos de cada etapa. La contraseña de aplicación nunca va en el repositorio.

Verificación (31 de diciembre de 2026, Supabase local + Mailpit): registro de paciente hasta Hoy, acompañante
que canjea un código creado por la paciente, "Ya tengo cuenta" en otro navegador, cerrar sesión, código
incorrecto y sin internet. El código vencido se prueba con el cliente simulado (`tests/nubeAcceso.test.ts`).
Capturas en `capturas/`.

**Consentimiento de investigación apagado** hasta la fase B del 013 (`src/config/investigacion.ts`): la pantalla de
consentimiento y Perfil no lo muestran y `crearCuenta` no guarda esa fila. El comité de ética ya aprobó el estudio;
falta que la app muestre el texto aprobado.

## Fuera de alcance

Bajar y subir datos (005c), avisos push (015), textos legales definitivos (013).
