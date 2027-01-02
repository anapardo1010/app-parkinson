# Cómo trabajamos con agentes

Cada spec de `specs/` lo implementa **una sesión de Claude Code**, en **su propia carpeta y rama**, y termina
en un **PR** que revisa una persona. La planeación (escribir specs, decidir el orden) se hace en una
**sesión central** que no implementa.

Plan completo y orden: `docs/mvp-1.0.md`. Tablero de avance: `specs/README.md`.

## 1. Abrir una sesión para un spec

Requisito: Node 22.13 o más nuevo (lo piden Expo 58 y React Native 0.88; GitHub Actions usa Node 22).
Con Node 20 la app todavía corre, pero cada comando avisa que la versión ya no es compatible.

En una terminal nueva (cambia `011` y el nombre por el spec que toque):

```bash
# 1. Ir al proyecto y traer lo último de GitHub
cd "/Users/anagabrielapardo/app pakinso/app-parkinson"
git switch main && git pull

# 2. Crear una carpeta de trabajo con su propia rama (no toca la carpeta principal)
git worktree add "../tulipan-011" -b spec/011-preparacion-agentes

# 3. Entrar a esa carpeta, instalar dependencias y abrir Claude
cd "../tulipan-011"
npm install
claude
```

Ya dentro de Claude, pega este mensaje:

```
Implementa el spec 011. Lee CLAUDE.md, docs/constitucion.md, docs/agentes.md y specs/011-*/spec.md.
Sigue la sección "Pasos de cada sesión" de docs/agentes.md.
```

Puedes tener 2 o 3 terminales así al mismo tiempo, **solo con specs que el tablero marque como paralelos**.

## 2. Pasos de cada sesión (para el agente)

1. Leer CLAUDE.md, la constitución, este archivo y el spec. Si el spec es ambiguo o contradice la constitución,
   preguntar antes de programar.
2. `superpowers:writing-plans` → guardar el plan en `specs/NNN-*/plan.md`.
3. `superpowers:executing-plans` (o `superpowers:subagent-driven-development` si el plan tiene muchas tareas).
4. Verificar: `npm run typecheck`, `npm run lint`, `npm test`. Si cambia una pantalla, revisarla en el
   navegador con el skill `browser-automation` y adjuntar captura al PR.
5. `superpowers:requesting-code-review` y corregir lo que encuentre.
6. Marcar el spec en `specs/README.md` y los criterios de aceptación cumplidos en su `spec.md`.
7. `superpowers:finishing-a-development-branch` → commit, push de la rama y PR con la plantilla.
8. Si algo descubierto afecta otro spec, escribirlo en la sección "Notas para otros specs" del PR.

## 3. Reglas para no chocar

- Una sesión toca solo lo de su spec. Si necesita cambiar algo de otro, lo anota en el PR; no lo hace.
- Las migraciones de base se numeran y nunca se edita una ya integrada a `main`.
- **Número de migración y de versión local del esquema:** varias sesiones pueden necesitar el siguiente número a
  la vez. Se trabaja con el siguiente libre, y **justo antes de abrir el PR** se integra `main` otra vez: si otra
  sesión ya tomó ese número, se renumera (archivo de `supabase/migrations/` y `ESQUEMA_Vn` de
  `src/data/esquema/versiones.ts`) y se vuelven a correr las pruebas. Nunca dos migraciones con el mismo número.
- **Datos de catálogo** (medicamentos, contactos, cuestionarios, contenido): viven en dos lugares y se cambian en
  los dos: la semilla local (`src/data/semilla/`, con su versión de esquema que los actualiza en celulares ya
  instalados) y una migración de Supabase.
- Archivos compartidos (`src/theme`, `src/components/ui.tsx`, `app.json`, `package.json`): cambios mínimos y
  mencionados en el PR.
- Todo lo que deba definir un especialista o el abogado se marca **provisional**.
- Nunca datos reales de personas en pruebas, capturas ni commits.
- **Supabase:** el conector de Supabase sirve para **consultar y verificar**. Ningún cambio de esquema, reglas o
  datos se hace directo en el proyecto: todo va como migración en `supabase/migrations` y se aplica con
  `supabase db push` después de un PR aprobado. Para experimentar, usar Supabase local (Docker).

## 4. Después del PR (para la persona)

1. Revisar el PR en GitHub. Si GitHub Actions marca error, pedirle a la sesión que lo corrija.
2. Hacer merge.
3. Limpiar la carpeta de trabajo:

```bash
cd "/Users/anagabrielapardo/app pakinso/app-parkinson"
git switch main && git pull
git worktree remove "../tulipan-011"
git branch -d spec/011-preparacion-agentes
```

## 5. Sesión central

Para planear (nuevos specs, cambiar el orden, resolver notas entre specs), abre Claude en la carpeta principal
en `main` y pide, por ejemplo: "Escribe el spec 005a siguiendo docs/mvp-1.0.md".

## 6. Probar en Android

El APK lo arma EAS Build en los servidores de Expo. Expo Go y el navegador no sirven para probar los recordatorios.

**Solo la primera vez** (en la carpeta del spec, con la cuenta de Expo de la coordinadora):

```bash
npx eas-cli@latest login
npx eas-cli@latest init          # agrega el projectId a app.json: hay que guardarlo en un commit

# Variables públicas de la app. Se leen de su .env.local, que no se sube.
set -a; source "../app-parkinson/.env.local"; set +a
npx eas-cli@latest env:set --name EXPO_PUBLIC_SUPABASE_URL --value "$EXPO_PUBLIC_SUPABASE_URL" --environment preview --visibility plaintext
npx eas-cli@latest env:set --name EXPO_PUBLIC_SUPABASE_ANON_KEY --value "$EXPO_PUBLIC_SUPABASE_ANON_KEY" --environment preview --visibility plaintext
npx eas-cli@latest env:list --environment preview
```

Avisos al acompañante (spec 015): el APK necesita también el archivo de Firebase, como variable de tipo archivo
(`GOOGLE_SERVICES_JSON`, lo lee `app.config.js`), y la llave de FCM en `eas credentials`. Pasos: PR del spec 015.

La llave debe empezar con `sb_publishable_`. **Nunca** subir a EAS la llave secreta (`service_role` o `sb_secret_`).
(`env:set` reemplaza a `env:create`, que quedó obsoleto.)

**Cada vez que se quiera un APK:**

```bash
npx eas-cli@latest build -p android --profile preview
```

La primera vez pregunta por la firma (*keystore*): responder que sí, que la cree Expo. **Nunca borrarla**: es la misma que
usará la Play Store, y sin ella no se puede actualizar la app instalada. Al terminar da un enlace y un código QR.
Cómo instalarlo: `docs/instalar-apk.md`. El `versionCode` sube solo y lo guarda EAS.

**Para depurar con la computadora:** crear las mismas variables con `--environment development`, compilar con
`--profile development` y abrir `npx expo start`.

**Permiso de alarmas y Play Store.** La app pide `SCHEDULE_EXACT_ALARM`: la persona lo activa en los ajustes, y sin él los
recordatorios llegan a una hora aproximada. No se usa `USE_EXACT_ALARM`, que se concede solo pero Google Play lo reserva a
apps de alarma o calendario. Antes de publicar en la tienda, revisar otra vez la política vigente.
