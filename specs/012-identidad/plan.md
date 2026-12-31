# Identidad Tulipán — Plan de implementación

> **Para agentes:** se ejecuta con `superpowers:executing-plans`, en la misma sesión.

**Meta:** que la app se llame, se vea y se presente como "Tulipán — Parkinson día a día".

**Arquitectura:** el nombre y la versión viven en `app.json`; los textos de identidad, en `src/config/identidad.ts`.
Un SVG fuente y un script generan todos los PNG con los colores de `src/theme`.

**Tecnología:** Expo 58, `expo-constants`, `react-native-svg`, `@resvg/resvg-js` (solo desarrollo).

**Spec:** `specs/012-identidad/spec.md`

## Restricciones

- `name: "Tulipán"`, `slug`/`scheme: "tulipan"`, `mx.tulipan.app` en Android y iOS.
- Colores solo de `src/theme`: fondo `colores.fondo`, flor `colores.coral`; tallo `colores.verde`, como el componente.
- Bienvenida: 18 px en cuerpo, nada debajo de 16 px. Zonas táctiles de 56 px o más.
- Los textos de demo dentro de pantallas se quedan (los quita 005b).

## Puntos de atención

- Ícono recortado por la máscara circular de Android → la figura cabe en la zona segura (66/108).
- Ícono de iOS con transparencia → `icon.png` debe ser opaco.
- El SVG fuente y el componente `Tulipan` se separan con el tiempo → prueba que compara los trazos.
- La pantalla de inicio no usa `splash-icon.png` (el plugin no tenía `image`) → configurarla.
- Versión ausente en `expo-constants` → mostrar "No disponible", nunca un número inventado.

## Tarea 1: nombre e identificadores

Archivos: `app.json`, `src/config/identidad.ts`, `src/app/bienvenida.tsx`, `README.md`, `tests/identidad.test.ts`.
Produce: `NOMBRE_APP`, `SUBTITULO_APP`, `RESPONSABLE_DATOS`, `textoVersion(version?: string | null): string`.

- [x] Pruebas de `app.json`, textos visibles y `textoVersion`; verlas fallar.
- [x] Implementar y verlas pasar.

## Tarea 2: aviso de React en web

Archivos: `src/lib/decorativo.ts`, `src/components/Icono.tsx`, `tests/identidad.test.ts`.
Produce: `propsDecorativo(plataforma: string): object` → `aria-hidden` en web; las props nativas en celular.

- [x] Prueba; verla fallar; implementar; confirmar en la consola del navegador.

## Tarea 3: íconos

Archivos: `assets/fuente/tulipan.svg`, `scripts/generar-iconos.mjs`, `assets/*.png`, `app.json`, `package.json`
(`npm run iconos`), `tests/iconos.test.ts`.

- [x] Pruebas de trazos, colores, medidas, opacidad y zona segura; verlas fallar.
- [x] Generar los PNG y revisar una captura a 48 px.

## Tarea 4: "Acerca de"

Archivos: `src/app/acerca.tsx`, `src/app/(tabs)/perfil.tsx`.

- [x] Pantalla con nombre, subtítulo, versión, responsable (provisional) y aviso de privacidad (en preparación hasta 013).
- [x] Revisar en el navegador: Perfil → Acerca de → regresar.

## Cierre

- [x] `typecheck`, `lint`, `test`, revisión de código, tablero, PR.
