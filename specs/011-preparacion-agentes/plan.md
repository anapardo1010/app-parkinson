# Spec 011 — Plan de implementación

> **Para agentes:** usar superpowers:executing-plans. Los pasos usan casillas (`- [ ]`).

**Meta:** dividir los tres archivos grandes de `src/data/` y agregar lint, CI y plantilla de PR, sin cambiar lo que hace la app.

**Arquitectura:** cada archivo grande se vuelve una carpeta con un `index.ts` que reexporta exactamente la misma API pública.
Lo interno (`exigir`, `bitacora`, `localAhora`, `AHORA_SQL`, `crearAzar`, `sembrarCatalogos`, `comunes`, `catalogo`) se exporta
entre archivos de la carpeta, pero **no** desde `index.ts`.

**Tecnología:** TypeScript, Expo SDK 58, Jest (jest-expo) con sql.js, ESLint flat config (`eslint-config-expo/flat`), GitHub Actions.

**Spec:** `specs/011-preparacion-agentes/spec.md`

## Restricciones globales

- Comportamiento idéntico; las pruebas existentes pasan sin modificarse.
- `@/data/repositorio`, `@/data/semilla` y `@/data/esquema` siguen siendo válidos; ningún import fuera de `src/data/` cambia.
- Ningún archivo nuevo de `src/data/` pasa de ~250 líneas.
- Sin cambios de esquema ni de `PRAGMA user_version`.
- CI con **Node 22** (decisión de la persona: Expo 58 y React Native 0.88 piden Node ≥ 22.13; el spec decía 20).
- Código, nombres y comentarios en español.

## Revisión: puntos de riesgo

1. `ESQUEMA_V1`/`ESQUEMA_V3` con un espacio o salto de línea distinto → la prueba nueva compara carácter por carácter con una copia.
2. `export *` filtra `exigir` a las pantallas → `index.ts` no reexporta `permisos.ts` ni `utilidades.ts`; prueba que `exigir` no está en el módulo.
3. Importación circular (`arranque` → `dosis`, `off` usa `estadoActual`) → las pruebas existentes de arranque la cubren.
4. Lint que cambia comportamiento al "corregir" → solo cambios mecánicos; si una regla pide otra cosa, se desactiva con justificación.
5. Referencias en documentación a las rutas viejas (`CLAUDE.md`, `README.md`) → actualizar a las rutas nuevas.

---

### Tarea 1: Copia de seguridad del esquema y división de `esquema.ts`

**Archivos:**
- Crear: `tests/esquema-original/v1.sql`, `tests/esquema-original/v3.sql` (volcados de los textos actuales, antes de tocar nada)
- Crear: `tests/esquema.test.ts`
- Crear: `src/data/esquema/{comunes,personas,tratamiento,cuestionarios,contenido,auditoria,indices,versiones,index}.ts`
- Borrar: `src/data/esquema.ts`

**Interfaces:** `index.ts` exporta `CATALOGOS`, `ESQUEMA_V1`, `ESQUEMA_V3`, `TABLAS` (mismos tipos que hoy).
`comunes.ts` exporta `comunes`, `catalogo(nombre)`, `CATALOGOS`. Cada sección exporta una constante `SQL_<SECCION>` con su texto
exacto (incluido el encabezado `-- ============ … ============`); `versiones.ts` exporta `ESQUEMA_V3`.

- [ ] Volcar los textos actuales con una prueba temporal que escribe los `.sql`; borrar la prueba temporal.
- [ ] Escribir `tests/esquema.test.ts`: `expect(ESQUEMA_V1).toBe(leer('v1.sql'))`, igual para V3, y `TABLAS.length === 24`.
- [ ] Correr: pasa contra el archivo viejo.
- [ ] Dividir; `index.ts` arma `ESQUEMA_V1` con la misma plantilla de hoy, interpolando las secciones.
- [ ] Correr `npx jest tests/esquema.test.ts` y `npm run typecheck`: pasan.

### Tarea 2: División de `semilla.ts`

**Archivos:** crear `src/data/semilla/{utilidades,catalogos,instrumentos,demo,off,calma,index}.ts`; borrar `src/data/semilla.ts`.

**Interfaces:** `index.ts` exporta `insertar`, `cargarInstrumento`, `cargarInstrumentos`, `DEMO`, `sembrarDatosDemo`,
`sembrarPrimerUso`, `sembrarEstadoOff`, `actualizarCalma`. `utilidades.ts` tiene `insertar` y `crearAzar` (archivo extra
al spec: ambos los usan varios archivos). `catalogos.ts` exporta `sembrarCatalogos`. `demo.ts` lleva `DEMO`, `HORARIOS`,
`sembrarDatosDemo` y `sembrarPrimerUso`.

- [ ] Mover el código sin cambiar cuerpos.
- [ ] `npm run typecheck` y `npm test`: pasan.

### Tarea 3: División de `repositorio.ts`

**Archivos:** crear `src/data/repositorio/{utilidades,permisos,arranque,sesion,consentimientos,dosis,tratamiento,cuestionarios,acompanantes,off,contenido,index}.ts`;
borrar `src/data/repositorio.ts`. Prueba: `tests/repositorio.test.ts`.

**Interfaces:** `utilidades.ts`: `AHORA_SQL`, `localAhora()`. `permisos.ts`: `exigir(db, usuarioId, pacienteId, nivel)`,
`bitacora(...)` (y `cargarReglas` privado). `index.ts` reexporta con `export *` los nueve módulos temáticos, nunca
`permisos` ni `utilidades`. La lista de nombres públicos queda igual a la de hoy.

- [ ] Escribir `tests/repositorio.test.ts`: las claves de `require('@/data/repositorio')` son exactamente la lista de exports actual
  (sacada del archivo viejo) y no incluyen `exigir`, `bitacora`, `localAhora`.
- [ ] Correr: pasa contra el archivo viejo.
- [ ] Dividir por las secciones `/* ============ … ============ */` del archivo.
- [ ] `npm run typecheck` y `npm test`: pasan. Ningún archivo de `src/data/` pasa de ~250 líneas (`wc -l`).
- [ ] Actualizar rutas en `CLAUDE.md` (regla 2 → `src/data/repositorio/permisos.ts`) y en el árbol de `README.md`.
- [ ] Commit de tareas 1–3.

### Tarea 4: ESLint

**Archivos:** `eslint.config.js`, `package.json` (script `"lint": "expo lint"` y devDependencies que instale `npx expo lint`).

- [ ] Correr `npx expo lint` (instala `eslint` y `eslint-config-expo`, crea `eslint.config.js`).
- [ ] Ignorar `dist/*`, `.expo/*`, `node_modules/*`.
- [ ] Corregir lo que marque sin cambiar comportamiento; si una regla no aplica, desactivarla en `eslint.config.js` con un comentario.
- [ ] `npm run lint`, `npm run typecheck`, `npm test`: pasan. Commit.

### Tarea 5: GitHub Actions y plantilla de PR

**Archivos:** `.github/workflows/revision.yml`, `.github/pull_request_template.md`.

- [ ] Flujo en `pull_request` y `push` a `main`: `actions/checkout`, `actions/setup-node` con `node-version: 22` y `cache: npm`,
  luego `npm ci`, `npm run typecheck`, `npm run lint`, `npm test`.
- [ ] Plantilla: spec, qué cambia, cómo se probó, casillas de constitución (accesibilidad, privacidad, sin borrar, sin internet,
  provisional), capturas si cambia una pantalla, "Notas para otros specs".
- [ ] Revisar `docs/agentes.md`: los comandos de la sección 1 ya se probaron al abrir esta sesión; anotar Node 22.
- [ ] Commit.

### Tarea 6: Verificación y cierre

- [ ] `npm run typecheck`, `npm run lint`, `npm test`.
- [ ] `npx expo start --web` y skill `browser-automation`: bienvenida, entrar como María, Hoy, off y calma.
- [ ] Revisión de código (superpowers:requesting-code-review) y correcciones.
- [ ] Marcar 011 en `specs/README.md` y los criterios en `spec.md`.
- [ ] Commit, push de la rama y PR.
