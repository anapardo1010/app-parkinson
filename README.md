# Tulipán — Parkinson día a día

App de seguimiento y divulgación sobre Parkinson. La persona se registra con su correo y un código de 6 números
(sin contraseña) y usa la app con sus propios datos, guardados en el celular. La cuenta vive en Supabase
(`supabase/README.md`); los registros se guardan primero en el celular y se sincronizan solos (spec 005c).

Para entrar hace falta `.env.local` con la URL y la llave publicable del proyecto (copie `.env.example`).
Las pruebas usan personas ficticias; ninguna corresponde a una persona real.

## Instalar Node 22

Primero revisa si ya lo tienes. Abre la terminal y escribe:

```bash
node -v
```

Si aparece `v22.13.0` o un número mayor (lo piden Expo 58 y React Native 0.88), ya puedes pasar a la siguiente sección.

### En Mac (con nvm)

1. Abre la app **Terminal**.
2. Instala nvm (administrador de versiones de Node):

   ```bash
   curl -o- https://raw.githubusercontent.com/nvm-sh/nvm/v0.40.1/install.sh | bash
   ```

3. Cierra la terminal y ábrela de nuevo.
4. Instala y activa Node 22:

   ```bash
   nvm install 22
   nvm use 22
   nvm alias default 22
   ```

5. Comprueba la instalación:

   ```bash
   node -v
   npm -v
   ```

> Si ya usas Homebrew, otra opción es: `brew install node@22` y luego
> `brew link --overwrite --force node@22`.

### En Windows (con winget)

1. Abre **PowerShell** (búscalo en el menú Inicio).
2. Instala Node 22:

   ```powershell
   winget install OpenJS.NodeJS.LTS
   ```

   Si quieres una versión 22 específica, revisa las disponibles con
   `winget show OpenJS.NodeJS --versions`.

3. Cierra PowerShell y ábrelo de nuevo.
4. Comprueba la instalación:

   ```powershell
   node -v
   npm -v
   ```

> Si necesitas cambiar entre versiones de Node, usa **nvm-windows**:
> `winget install CoreyButler.NVMforWindows`, cierra y abre PowerShell, y luego
> `nvm install 22` y `nvm use 22`.

> Si PowerShell bloquea `npm` o `npx` con un error de "ejecución de scripts", ejecuta
> `Set-ExecutionPolicy -Scope CurrentUser RemoteSigned` y responde `S`.

## Cómo verla en tu celular

1. Instala **Expo Go** desde App Store o Google Play (versión para SDK 58).
2. En tu computadora, con Node 22.13 o superior (ver la sección anterior):

   ```bash
   npm install
   npx expo login -- iniciar sesion de ser necesario
   npx expo start --go
   ```

3. Escanea el código QR con la cámara (iPhone) o con Expo Go (Android).

Los recordatorios solo se prueban con el APK: ver `docs/instalar-apk.md` y "Probar en Android" en `docs/agentes.md`.

También puedes verla en el navegador con `npx expo start --web`.

## Qué incluye

| Pantalla | Qué muestra |
| --- | --- |
| Bienvenida → Registro | "Empezar": quién usa la app, correo, código de 6 números, aviso de privacidad, nombre y primer uso. "Ya tengo cuenta": correo y código |
| Consentimiento | Aviso de privacidad y, por separado, la participación opcional en investigación |
| Unirse | El acompañante escribe el código que le compartió la persona |
| Hoy | Próxima dosis, "Ya la tomé" con deshacer, botón "Estoy en off", ánimo del día y avance |
| Estado off | Registro de un toque, aviso simulado al acompañante elegido, pantalla de calma: respiración guiada con música de fondo, sonidos generados en el celular, y juegos con niveles (memoria, sudoku, ordena las letras) |
| Registro de dosis | Tomada, tomada tarde o no tomada con motivo |
| Tratamiento | Medicamentos con horarios y citas |
| Mi evolución | Ánimo, adherencia y puntualidad, patrón de off después de la toma (provisional), síntomas (provisional) |
| Calendario | Adherencia por día con color, marca y texto |
| Aprende y Directorio | Episodios del podcast (se ven también sin internet) y directorio de apoyo de Puebla |
| Perfil y Acompañantes | Invitar con código, retirar acompañantes, elegir a quién avisar en un off, recordatorios, investigación, cerrar sesión |

## Estructura

```
src/
├── app/                    Pantallas (Expo Router: cada archivo es una ruta)
├── components/             Botones, textos, íconos y gráficas reutilizables
├── config/cuestionarios/   Cuestionarios en JSON (ánimo, síntomas, perfil inicial)
├── data/
│   ├── esquema/            Las 24 tablas del modelo + catálogos, por sección
│   ├── semilla/            Datos base (sin personas) y personas ficticias solo para pruebas
│   ├── nube/               Supabase: cliente, entrar con código y cuenta
│   ├── repositorio/        Consultas por tema; cada una verifica permisos (permisos.ts)
│   └── db/                 Conexión: expo-sqlite (celular) y sql.js (web)
├── features/
│   ├── adherencia/         Cálculo de adherencia y puntualidad (definido)
│   ├── permisos/           puede_ver / puede_registrar (mismas reglas que tendrá Supabase)
│   └── cuestionarios/      Lectura de los cuestionarios configurables
├── notifications/          Recordatorios locales
├── session/                Sesión (cuenta de Supabase + base local)
└── theme/                  Colores, tipografía y espacios
docs/                       Constitución del proyecto
specs/                      Specs para spec-driven development
tests/                      Pruebas de adherencia, permisos y base de datos
```

## Cuestionarios del neurólogo y del psicólogo

Los cuestionarios **no están en el código**: viven en `src/config/cuestionarios/*.json`.
Para cambiar uno, se edita su archivo, se sube `version` y se marca `"provisional": false`.
Al abrir la app, se carga en las tablas `instrumento`, `pregunta` y `opcion_respuesta`.
Las respuestas anteriores quedan ligadas a la versión que se contestó.

## Comandos

```bash
npm test            # pruebas
npm run typecheck   # verificación de tipos
npm run export:web  # versión web estática en dist/
```

## Pendiente para producción

- Conectar Supabase (inicio de sesión real con código por correo y reglas Row Level Security).
- Instrumentos definitivos de los especialistas y reporte en PDF para el médico.
- Textos legales del asesor y el comité de ética.
