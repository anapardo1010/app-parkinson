# Spec 012 — Identidad: Tulipán

Estado: **implementado** · Ola 0 · Depende de: 011 · Bloquea: 018 (distribución)

Parte de `docs/mvp-1.0.md`.

## Qué debe hacer

1. **Nombre.** "Tulipán" como nombre de la app; "Parkinson día a día" como subtítulo.
   - `app.json`: `name: "Tulipán"`, `slug: "tulipan"`, `scheme: "tulipan"`,
     `android.package: "mx.tulipan.app"`, `ios.bundleIdentifier: "mx.tulipan.app"`.
   - Reemplazar `[Nombre de la app]` en `src/app/bienvenida.tsx` por el nombre y el subtítulo.
   - Buscar en todo el repositorio "App Parkinson", "app-parkinson" visibles para el usuario y "(demo)" en el
     nombre, y cambiarlos. (Los textos de demo dentro de pantallas se quitan en 005b, no aquí.)
2. **Ícono y pantalla de inicio** a partir del tulipán de `src/components/Icono.tsx` (`Tulipan`):
   - Generar `assets/icon.png` (1024×1024), `android-icon-foreground.png`, `android-icon-background.png`,
     `android-icon-monochrome.png`, `splash-icon.png` y `favicon.png`.
   - Colores solo de `src/theme` (fondo `colores.fondo`, tulipán `colores.coral`).
   - Corregir el aviso de React en el navegador "React does not recognize the `i…` prop", que viene del
     componente `Tulipan` (react-native-svg en web, visto en `bienvenida.tsx`). Confirmar en la consola del
     navegador que ya no aparece.
   - Guardar el SVG fuente en `assets/fuente/tulipan.svg` y el script que genera los PNG en
     `scripts/generar-iconos.mjs` (para poder regenerarlos).
3. **Página de "Acerca de"** en Perfil: nombre, subtítulo, versión (de `app.json` vía `expo-constants`),
   responsable de los datos (provisional: Araliz López Pintor) y enlace al aviso de privacidad (que llega en 013).

## Reglas

| Regla | Valor |
| --- | --- |
| Identificador Android | `mx.tulipan.app` — no se puede cambiar una vez publicado en Play Store |
| Ícono | Legible a 48 px; el ícono monocromo de Android sin degradados |
| Accesibilidad | El texto de bienvenida respeta 18 px en cuerpo y nada debajo de 16 px |

## Criterios de aceptación

- [x] Ningún texto visible dice "App Parkinson" ni "[Nombre de la app]".
- [x] `app.json` tiene el nombre, `slug`, `scheme` y los identificadores de arriba.
- [x] Los íconos se ven bien en la vista web y en una captura de 48 px (adjuntar captura en el PR).
- [x] "Acerca de" muestra la versión real.
- [x] La consola del navegador ya no muestra el aviso "does not recognize the … prop" en la bienvenida.
- [x] `npm run typecheck`, `npm run lint`, `npm test` pasan.

## Pendiente

- Revisión de marca en el IMPI antes de publicar en tiendas (no bloquea el piloto).
