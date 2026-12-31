# Spec 011 — Preparación para trabajar con varios agentes

Estado: **implementado** (falta confirmar GitHub Actions en el PR) · Ola 0 · Depende de: nada · Bloquea: todos los demás

Parte de `docs/mvp-1.0.md`. Cambio de estructura sin cambiar lo que hace la app.

## Por qué

Varias sesiones de Claude van a trabajar en paralelo, cada una en su spec. Hoy casi todo pasa por tres
archivos grandes (`src/data/repositorio.ts` de 746 líneas, `semilla.ts` y `esquema.ts`), que importan 23
archivos. Si dos sesiones los editan a la vez, chocan. Además no hay revisión automática en los PR.

## Qué debe hacer

1. **Dividir `src/data/repositorio.ts` por tema** en `src/data/repositorio/`, siguiendo sus secciones actuales:
   `arranque.ts`, `permisos.ts`, `sesion.ts`, `consentimientos.ts`, `dosis.ts`, `tratamiento.ts`,
   `cuestionarios.ts`, `acompanantes.ts`, `off.ts`, `contenido.ts`, `utilidades.ts`.
   `src/data/repositorio/index.ts` reexporta todo, así que **ningún import existente cambia**
   (`from '@/data/repositorio'` sigue funcionando).
2. **Dividir `src/data/semilla.ts`** en `src/data/semilla/`: `catalogos.ts`, `instrumentos.ts`,
   `demo.ts` (personas y registros ficticios), `off.ts`, `calma.ts`, con `index.ts` que reexporta.
3. **Dividir `src/data/esquema.ts`** en `src/data/esquema/` por las secciones del SQL
   (personas, tratamiento, cuestionarios, contenido, auditoría, índices, versiones posteriores), con `index.ts`
   que arma `ESQUEMA_V1` y `ESQUEMA_V3` idénticos a los de hoy, carácter por carácter.
4. **ESLint** con `eslint-config-expo` (`npx expo lint` lo instala) y script `npm run lint`. Corregir lo que marque
   o desactivar reglas con justificación en el archivo de configuración.
5. **GitHub Actions** (`.github/workflows/revision.yml`): en cada PR y en cada push a `main`, con Node 20:
   `npm ci`, `npm run typecheck`, `npm run lint`, `npm test`.
   *Se usa Node 22: Expo 58 y React Native 0.88 piden Node 22.13 o más nuevo (decisión de la persona, 30 dic 2026).*
6. **`docs/agentes.md`** ya existe (lo escribió la sesión central): revisar que los comandos que menciona funcionen.
7. **Plantilla de PR** (`.github/pull_request_template.md`): spec, qué cambia, cómo se probó, casillas de
   constitución (accesibilidad, privacidad, sin borrar, sin internet, provisional), capturas si cambia una pantalla.

## Reglas

| Regla | Valor |
| --- | --- |
| Comportamiento | Idéntico. Las pruebas existentes pasan sin modificarse, salvo rutas de import en `tests/` si hiciera falta |
| Imports | `@/data/repositorio`, `@/data/semilla` y `@/data/esquema` siguen siendo válidos |
| Tamaño | Ningún archivo nuevo de `src/data/` pasa de ~250 líneas |
| Base de datos | Sin cambios de esquema ni de `PRAGMA user_version` |

## Criterios de aceptación

- [x] `npm run typecheck`, `npm run lint` y `npm test` pasan en local.
- [ ] El flujo de GitHub Actions corre y pasa en el PR.
- [x] Una prueba nueva compara `ESQUEMA_V1` y `ESQUEMA_V3` con una copia de los textos actuales (no cambiaron).
- [x] La app abre en el navegador (`npx expo start --web`): bienvenida, entrar como María, Hoy, off y calma funcionan.
- [x] `specs/README.md` marca 011 como implementado.

## Fuera de alcance

Quitar la demo (005b), cambiar nombre o ícono (012), Supabase (005a).
