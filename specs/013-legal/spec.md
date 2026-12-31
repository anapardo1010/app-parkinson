# Spec 013 — Legal: aviso de privacidad, consentimientos y derechos ARCO

Estado: **fase A implementada** (falta la revisión del abogado) · fase B pendiente · Ola 2 · Depende de: fase A nada; fase B 005c
Paralelo con: fase A con todo (no toca `src/`); fase B con 002, 003, 014, 006, 020

Parte de `docs/mvp-1.0.md`. Todo lo que produce este spec es **provisional hasta que lo revise un abogado**,
y así se marca en los documentos y en la app.

## Contexto

- La app guarda **datos personales sensibles** (salud) de personas con Parkinson y de sus acompañantes.
- Ley aplicable: **Ley Federal de Protección de Datos Personales en Posesión de los Particulares**, publicada en
  el DOF el 20 de marzo de 2025 (abrogó la de 2010), con su última reforma del 14 de noviembre de 2025. La
  autoridad ya no es el INAI: sus funciones pasaron a la **Secretaría Anticorrupción y Buen Gobierno**.
  Texto vigente: https://www.diputados.gob.mx/LeyesBiblio/pdf/LFPDPPP.pdf
- **Responsable de los datos (provisional): Araliz López Pintor.** Los documentos se redactan **desde cero**
  para esta app (no hay un aviso previo del que partir).
- Proveedores que tratan datos por encargo: Supabase (base de datos, servidores en EE. UU.), Resend (correos),
  Expo (avisos push), servicio de reporte de errores (spec 017). Ninguno recibe datos para fines propios.
- La constitución prohíbe borrar físicamente; la ley da derecho de cancelación. Hay que reconciliarlos.

## Fase A — Investigación y documentos (no toca código; puede empezar ya)

1. **Investigación** en `docs/legal/investigacion.md`: qué exige la ley vigente (y su reglamento, si ya se
   publicó) para este caso, con el artículo citado en cada punto:
   - elementos obligatorios del aviso de privacidad integral y del simplificado;
   - consentimiento **expreso** para datos sensibles y cómo obtenerlo en una app (mecanismo de autenticación);
   - finalidades primarias y secundarias (la investigación es secundaria y requiere consentimiento aparte);
   - remisión a encargados frente a transferencia; datos alojados fuera de México;
   - derechos ARCO: plazos de respuesta, medios, qué se puede negar; bloqueo y supresión;
   - revocación del consentimiento;
   - medidas de seguridad y aviso de vulneraciones;
   - uso de datos para investigación científica y su anonimización;
   - personas que no pueden consentir por sí mismas (cuando el acompañante llena los datos).
   Fuentes primarias (texto de la ley en diputados.gob.mx, DOF); despachos y guías solo como apoyo y citadas.
2. **Documentos** en `docs/legal/` (Markdown, español de México, trato de "usted", frases cortas):
   - `aviso-privacidad-integral.md`
   - `aviso-privacidad-simplificado.md` (lo que se ve en la app; enlaza al integral)
   - `consentimiento-uso.md` (datos sensibles para usar la app; expreso)
   - `consentimiento-investigacion.md` (separado, opcional, revocable; explica la anonimización del spec 007)
   - `terminos-de-uso.md` (no diagnostica, no recomienda dosis, no atiende emergencias)
   - `revision-abogado.md`: lista de puntos que el abogado debe confirmar, con la duda concreta de cada uno.
   Cada documento lleva arriba: versión, fecha y la marca **"Provisional: pendiente de revisión legal"**.
3. **Política de cancelación** (en `investigacion.md` y reflejada en el aviso): al pedir cancelación, los datos
   se **bloquean** de inmediato (nadie los ve ni se exportan) y, terminado el plazo que indique la ley, se
   **anonimizan** de forma irreversible con la excepción de la constitución §5 (detalle en `investigacion.md` §9.5).
   No se borra ninguna fila. *(Actualizado tras la fase A.)*

Datos del responsable que faltan (dejar como `[PENDIENTE: …]` y listarlos en `revision-abogado.md`):
domicilio para oír notificaciones, correo para solicitudes ARCO, nombre de la institución si la hay.

## Fase B — Integración en la app (después de 005c)

4. **Textos como datos:** los documentos se cargan en `documento_legal` (versión, vigencia, resumen, texto) desde
   archivos en `src/config/legal/`, igual que los cuestionarios. Cambiar un texto = cambiar el archivo y subir versión.
5. **Primer uso:** antes de guardar cualquier dato de salud, la persona ve el aviso simplificado y acepta el
   consentimiento de uso con un toque explícito ("Acepto"), con enlace al aviso integral. El consentimiento de
   investigación se ofrece **aparte**, después, con "Sí, quiero participar" y "Ahora no" del mismo tamaño.
   Cada aceptación se guarda en `consentimiento` con versión, fecha y usuario.
   **Observación de la prueba en Android (31 dic 2026):** hoy "Leer aviso completo" no hace nada. La persona debe
   poder **leer el aviso** al entrar: el simplificado en la misma pantalla, legible sin tocar nada, y el integral
   completo con un toque, sin salir de la app y sin internet.
6. **Nueva versión del aviso:** si cambia la versión de un documento, la app lo muestra al abrir y pide aceptar de nuevo.
7. **Pantalla "Mis datos y privacidad"** en Perfil:
   - ver el aviso integral, los términos y lo que aceptó (con fecha);
   - **Acceso:** descargar sus datos en un archivo legible;
   - **Rectificación:** dónde corregir cada dato (enlaces a las pantallas que ya editan);
   - **Oposición / revocación:** dejar de participar en investigación con un toque (efecto inmediato en 007);
   - **Cancelación:** solicitarla, con explicación clara de que se bloquea y después se anonimiza; se puede
     deshacer mientras está en bloqueo;
   - correo del responsable para cualquier otra solicitud.
8. **Registro de solicitudes:** tabla `solicitud_arco` (tipo, estado, fechas, `usuario_id`; nunca se borra),
   con migración local y su equivalente en Supabase.
9. **Acompañantes:** su propio consentimiento de uso. Si un acompañante registra datos de la persona, el
   consentimiento de la persona es el que cuenta para sus datos de salud.

## Reglas

| Regla | Valor |
| --- | --- |
| Separación | Usar la app e investigación son consentimientos distintos (constitución §3) |
| Botones | "Acepto" nunca preseleccionado; aceptar y rechazar del mismo tamaño |
| Lenguaje | Comprensible para un adulto mayor: frases cortas, sin jerga legal en el simplificado |
| Provisional | Cada documento y la pantalla de consentimiento muestran que está pendiente de revisión legal |
| Borrado | Nunca físico: bloqueo y anonimización |

## Criterios de aceptación

**Fase A**
- [x] `investigacion.md` cita el artículo de la ley vigente en cada requisito.
- [x] Los seis documentos existen, con versión, fecha y marca de provisional.
- [x] El aviso integral cubre cada elemento obligatorio que lista `investigacion.md` (tabla de verificación al final).
- [x] `revision-abogado.md` lista los datos pendientes del responsable y las dudas concretas.

**Fase B**
- [ ] No se guarda ningún dato de salud antes de aceptar el consentimiento de uso (prueba automática).
- [ ] Rechazar investigación no impide usar la app (prueba automática).
- [ ] Revocar investigación saca a la persona de la siguiente exportación (prueba con 007 o simulada).
- [ ] Una solicitud de cancelación bloquea el acceso de acompañantes de inmediato (prueba automática).
- [ ] Cambiar la versión del aviso vuelve a pedir aceptación.
- [ ] `npm run typecheck`, `npm run lint`, `npm test` pasan; capturas de las pantallas en el PR.

## Fuera de alcance

Revisión por abogado (la hace una persona), aprobación del comité de ética, textos para Play Store.
