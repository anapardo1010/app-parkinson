# Spec 018a — APK de prueba

Estado: **implementado; falta compilar y la prueba en un Android** (plan y decisiones: `plan.md`) · Entre la ola 1 y la ola 2 · Depende de: 005c · Adelanta una parte del 018

Parte de `docs/mvp-1.0.md`. La ola 1 se probó en el navegador, donde **no hay recordatorios** ni almacenamiento
cifrado. Antes de seguir con la ola 2 hay que ver la app completa en un Android real.

## Qué es

Un **APK** que arma EAS Build en los servidores de Expo, con la cuenta de la coordinadora. Se instala desde un
enlace, sin tienda y sin computadora. Es para que la coordinadora pruebe, todavía **no** para el equipo (eso es el
018, con EAS Update y la lista de instalación).

## Qué debe hacer la sesión

1. **`eas.json`** con dos perfiles:
   - `development`: development build (para depurar con la computadora si hace falta).
   - `preview`: APK instalable (`android.buildType: "apk"`, `distribution: "internal"`), con
     `environment: "preview"` para leer las variables de EAS.
   - Número de versión de Android (`versionCode`) que suba solo en cada compilación (`autoIncrement`, con la
     versión guardada en EAS).
   Revisar en la documentación de Expo SDK 58 la forma actual de cada campo antes de escribirlo.
2. **Variables:** `EXPO_PUBLIC_SUPABASE_URL` y `EXPO_PUBLIC_SUPABASE_ANON_KEY` (llave **publicable**) como
   variables de entorno de EAS, entorno `preview`. `.env.local` no se sube y no debe ser necesario para compilar.
   Documentar los comandos `eas env:create` exactos. Ninguna llave secreta en EAS ni en el repositorio.
3. **Recordatorios en Android** (`src/notifications/`):
   - Canal propio "Recordatorios de medicamento" con importancia alta y sonido, creado al arrancar
     (`setNotificationChannelAsync`), y usado por cada recordatorio. Otro canal para los avisos de *off*.
   - Permiso de notificaciones de Android 13+ pedido en el momento adecuado (al guardar el primer horario, con
     una explicación antes), no al abrir la app.
   - **Puntualidad:** investigar si los recordatorios diarios de expo-notifications llegan a tiempo con el
     celular bloqueado (Doze) y si hace falta la alarma exacta (`SCHEDULE_EXACT_ALARM`). Ojo: `USE_EXACT_ALARM`
     solo lo permite Google Play a apps de alarma o calendario; documentar la decisión y su efecto en la tienda.
   - Texto para la persona si su celular retrasa o bloquea avisos (ahorro de batería en Samsung, Xiaomi,
     Motorola): en Perfil, "Si los recordatorios no suenan…", con pasos cortos.
4. **Ícono y nombre:** confirmar que el APK se instala como "Tulipán" con el ícono del 012 (adaptativo y
   monocromo).
5. **Instrucciones** en `docs/instalar-apk.md`, en lenguaje sencillo y con trato de "usted": abrir el enlace,
   permitir "instalar apps de origen desconocido", abrir Tulipán, dar permiso de notificaciones. Sin capturas con
   datos reales.
6. **`docs/agentes.md`:** sección corta "Probar en Android" con los comandos de compilación.

## Lo que hace la coordinadora (la sesión le da los comandos exactos)

`npx eas-cli login` → `npx eas-cli init` (agrega el `projectId` a `app.json`; la sesión lo integra en su PR) →
crear las dos variables → `npx eas-cli build -p android --profile preview` → instalar desde el enlace.

La firma de la app (keystore) la crea y guarda EAS. **Nunca se borra**: es la misma que usará la Play Store.

## Lista de prueba en el Android (la llena la coordinadora; va en el PR)

- [ ] Se instala como "Tulipán" con su ícono; la pantalla de inicio se ve bien.
- [ ] Registro con correo y código de 6 números (correo real del equipo, nunca de un paciente).
- [ ] Perfil → "Si los recordatorios no suenan…" → "Probar un recordatorio" (3 minutos; el formulario solo
      ofrece horas pares), y luego uno de verdad a la siguiente hora par: **suena** con la app abierta,
      cerrada y con el celular bloqueado. Anotar cuántos minutos tardó.
- [ ] "Tomada" desde la notificación registra la toma; "Recordarme en 15 minutos" funciona.
- [ ] Modo avión: registrar una toma y un *off*; quitar el modo avión y ver "Todo guardado" en Perfil.
- [ ] Cerrar la app por completo y volver a abrir: la sesión sigue (guardada cifrada).
- [ ] Cerrar sesión: los datos de salud desaparecen del celular y los recordatorios dejan de sonar.
- [ ] Ejercicios de calma: la música suena y se detiene.

## Fuera de alcance

Distribuir al equipo, EAS Update, iOS, Play Store (018 y después).
