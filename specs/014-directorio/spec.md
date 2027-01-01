# Spec 014 — Directorio de apoyo (Puebla)

Estado: **implementado (en PR); falta verificar los números por teléfono** · Ola 2 · Depende de: 005c · Paralelo con: 022, 020, 002 (ver numeración en `docs/agentes.md` §3)

Hoy la pantalla existe (`src/app/directorio.tsx`) con contactos ficticios, el teléfono como "[Teléfono]" y un
"Estado: Ciudad de México" que **parece una lista pero no se despliega** (observación de la prueba en Android).
La 1.0 es para Puebla.

## Qué debe hacer

1. **Contactos reales.** Empezar con los que dio el equipo:

   | Contacto | Categoría | Teléfono / sitio |
   | --- | --- | --- |
   | Casa del Abue (DIF) | Estancias | 222 242 2515 |
   | Hospital Ángeles Puebla | Hospitales | 222 303 6600 |
   | Hospital Puebla | Hospitales | 222 594 0600 |
   | CHRISTUS MUGUERZA Hospital UPAEP | Hospitales | 222 229 8100 · https://christusmuguerza.com.mx/hospital-upaep/ |
   | Clínica Médica UPAEP | Hospitales | https://upaep.mx/csi/clinica-medica |

   Completar cada uno (dirección corta, horario, qué ofrece para Parkinson si lo dice su fuente) **solo con
   fuentes oficiales**: el sitio de la institución, el gobierno de Puebla, el DIF, el IMSS, el ISSSTE, los SSEP.
   Investigar además, con la misma regla, 5 a 10 lugares más de Puebla: atención neurológica pública
   (p. ej. IMSS, ISSSTE, Hospital General), salud mental y línea de crisis, rehabilitación, asociaciones o grupos de
   apoyo de Parkinson. Cada dato lleva su fuente en un archivo del spec (`fuentes.md`). **Nada inventado ni de
   directorios comerciales.**
2. **Verificación.** Todo contacto entra como `revisado`, no `publicado`, con `verificado_en` vacío. La app muestra
   solo los `publicados`. La sesión deja una lista `specs/014-directorio/verificar.md` para que una persona del
   equipo llame a cada número y confirme horario; al confirmarse, se publica con la fecha (un cambio de datos que
   puede hacer la sesión central). Para el piloto, publicar los 5 del equipo, que ya se conocen.
3. **Selector de estado real.** Toque grande → lista de estados con Puebla primero y luego el resto en orden;
   empieza en el estado del perfil del paciente (o Puebla si no hay). Si un estado no tiene contactos: "Todavía no
   tenemos contactos en este estado. Si conoce uno, avísenos." con el botón de reporte.
4. **Cada contacto:** nombre, categoría (texto e ícono, no solo color), teléfono visible, horario, y tres acciones
   de 56 px: **Llamar**, **Sitio web** (si hay) y **Cómo llegar** (abre Mapas con la dirección, si hay).
   "Verificado el 12 de enero de 2027" en texto pequeño (16 px).
5. **"Este dato está mal"** en cada contacto: guarda un `reporte_contacto` (ya existe la tabla) con un comentario
   opcional. No pide datos personales. El equipo los revisa en el panel (anotar cómo en `supabase/README.md`).
6. **Sin internet:** el directorio está guardado en el celular y funciona sin conexión (constitución §6). Los
   contactos nuevos bajan con la sincronización (revisar si `contacto_directorio` ya baja; si no, agregarlo a las
   tablas de referencia del 005c).
7. **911 y línea de crisis** siguen arriba, siempre visibles. Confirmar en fuente oficial el número de la Línea de
   la Vida (salud mental, gratuita, 24 horas) antes de agregarlo.

## Datos

- Contactos en la semilla local (con versión de esquema que reemplace los ficticios en celulares instalados, usando
  `eliminado_en`, no borrado) **y** en una migración de Supabase.
- Quitar los contactos ficticios de la demo.

## Pruebas

- [x] El selector abre, muestra Puebla primero y filtra; con un estado sin contactos sale el mensaje.
- [x] Solo aparecen contactos publicados.
- [x] "Llamar" abre el marcador con el número correcto; "Sitio web" y "Cómo llegar" abren lo suyo (navegador).
- [ ] Lo mismo en un Android real: marcador y Mapas.
- [x] "Este dato está mal" guarda el reporte y sube al reconectar.
- [x] Modo avión: el directorio se ve completo.
- [x] Cada contacto publicado tiene fuente en `fuentes.md`.
- [x] `npm run typecheck`, `npm run lint`, `npm test` y `supabase test db` pasan.

## Fuera de alcance

Otros estados (el selector ya queda listo), búsqueda por distancia, reseñas.
