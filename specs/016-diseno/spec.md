# Spec 016 — Diseño: revisión pantalla por pantalla (a, b, c)

Estado: **pendiente** · Ola 3 · Depende de: ola 2 integrada (no empezar con 015 o 006 abiertos: tocan las mismas
pantallas) · Tres sesiones **en fila**: 016a primero (componentes compartidos), después 016b y 016c en paralelo.

Objetivo: que cada pantalla cumpla la constitución y CLAUDE.md (texto de 16 px o más y 18 px en cuerpo, zonas de
toque de 56 px, solo toques simples, ningún estado solo con color, "usted", frases cortas) y se sienta como una app
terminada, no como una demo.

## Lo que ya se sabe que falla

- **32 textos de menos de 16 px** en 13 archivos (`grep -rn "fontSize: 1[0-5]\b" src`), incluidos
  `src/components/ui.tsx`, `formulario.tsx`, `graficas.tsx`, la barra de pestañas y la pantalla de consentimiento.
- Pendientes del 005b: mensajes de "Reenviar código" poco precisos; un código pegado con texto de más se recorta
  mal; falta "Atrás" en las pantallas de nombre y de consentimiento.
- El tulipán de la app (línea delgada) no es el del ícono (relleno) del spec 012.
- Revisar cualquier texto con "[…]" o de ejemplo que haya quedado de la demo.

## Qué revisa cada sesión, en cada pantalla

1. **Estados:** vacío (primera vez, sin datos: qué hacer, con un botón), cargando (sin saltos), error (qué pasó y
   qué hacer, sin códigos técnicos), sin internet, y con mucho texto (nombres largos, letra grande del sistema).
2. **Tamaños y contraste:** 16/18 px mínimos; contraste AA (4.5:1) contra el fondo; zonas de toque de 56 px
   medidas, no a ojo.
3. **Letra grande del celular:** con el tamaño de fuente del sistema al máximo, nada se corta ni se encima.
4. **Lector de pantalla (TalkBack):** cada botón dice qué hace; los íconos decorativos se ignoran; el orden de
   lectura tiene sentido.
5. **Textos:** "usted", frases cortas, sin jerga ("off" se explica la primera vez), sin signos de exclamación
   innecesarios, sin "[…]".
6. **Consistencia:** botones, tarjetas y títulos salen de `src/components/ui.tsx` y colores y tipografía de
   `src/theme`. Nada de colores sueltos.

## Reparto

- **016a — Base y Hoy:** componentes compartidos (`ui.tsx`, `formulario.tsx`, `graficas.tsx`, barra de pestañas),
  el tulipán unificado, Hoy, dosis, *off* y calma. Va primero porque cambia lo que usan las demás.
- **016b — Tratamiento, calendario y evolución:** tratamiento, agregar medicamento, citas, calendario, evolución,
  cuestionarios y el resumen del 006.
- **016c — Cuenta y primer uso:** bienvenida, registro, consentimiento, primer uso, perfil, acompañantes, unirse,
  directorio, Aprende, Acerca de y la pantalla de recordatorios.

## Entrega de cada sesión

- Capturas antes y después de cada pantalla, con datos ficticios, en tamaño normal y con letra grande del sistema.
- Prueba automática que falle si aparece un `fontSize` menor a 16 fuera de una lista de excepciones justificadas.
- Lista en el PR de lo que se cambió y de lo que se dejó para otro spec.

## Fuera de alcance

Funciones nuevas, cambios de flujo (se anotan y se proponen), modo oscuro, tabletas.
