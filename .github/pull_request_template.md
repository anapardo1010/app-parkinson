## Spec

<!-- Número y nombre, por ejemplo: specs/011-preparacion-agentes -->

## Qué cambia

-

## Cómo se probó

- [ ] `npm run typecheck`
- [ ] `npm run lint`
- [ ] `npm test`
- [ ] Revisado en el navegador (`npx expo start --web`), si cambia una pantalla

## Constitución (`docs/constitucion.md`)

- [ ] **Accesibilidad:** texto de 16 px o más (18 px en cuerpo), zonas táctiles de 56 px o más, solo toques simples, ningún estado solo con color.
- [ ] **Privacidad:** todo acceso a datos de salud pasa por `exigir(...)`; la autoría (`registrado_por`, `fuente`) la calcula el repositorio.
- [ ] **Sin borrar:** se usa `eliminado_en`; los registros clínicos solo se agregan.
- [ ] **Sin internet:** recordatorios, registro de dosis y directorio funcionan sin conexión.
- [ ] **Provisional:** lo que deben definir especialistas o el asesor legal está marcado como provisional.
- [ ] Sin datos reales de personas en pruebas, capturas ni commits.

## Capturas

<!-- Si cambia una pantalla. Solo con datos ficticios. -->

## Notas para otros specs

<!-- Lo que descubrió esta sesión y afecta a otro spec. Si no hay, escriba "Ninguna". -->
