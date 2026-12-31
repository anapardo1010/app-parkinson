# Tulipán 1.0 — Diseño del primer producto (piloto)

Fecha: 30 de diciembre de 2026 · Estado: **en revisión**

Este documento dice qué es la versión 1.0, qué entra y qué no, y cómo se construye con varios agentes.
Cada parte se convierte en un spec en `specs/`. Si algo aquí contradice `docs/constitucion.md`, gana la constitución.

## 1. Qué es y por qué

**Tulipán: Parkinson día a día** pasa de demo a producto real. El equipo (todos con Android) la instala por
enlace y la usa con familiares y conocidos que viven con Parkinson o les acompañan, **guardando datos reales**.
Lo que se aprenda en ese piloto se corrige y después se publica en Play Store y App Store.

Éxito del piloto:
- Una persona descarga la app, se registra con su correo y usa todo sin ayuda técnica.
- Un acompañante se une con un código y recibe un aviso real cuando la persona registra un off.
- Nadie pierde datos: sin internet se registra, al volver la conexión se sincroniza.
- El equipo reporta problemas desde la app y llegan las versiones nuevas sin reinstalar.

## 2. Metas, no metas y anti-metas

**Metas**
- Producto terminado: textos legales casi finales, diseño refinado pantalla por pantalla, sin rastro de la demo.
- Datos reales en la nube con reglas de acceso por persona.
- Exportación seudonimizada para investigación construida (apagada hasta la aprobación de ética).

**No metas (1.0)**
- iPhone (requiere cuenta de Apple Developer); publicación en tiendas.
- Inicio de sesión con celular (SMS o WhatsApp): queda para la publicación en tiendas.
- Cuestionarios definitivos de neurólogo y psicólogo (no participan por ahora).
- PDF imprimible para el médico.

**Anti-metas (fracaso aunque "funcione")**
- Que un acompañante vea datos de alguien con quien no tiene vínculo activo.
- Que la app parezca diagnosticar o recomendar dosis.
- Que se pierdan registros por falta de conexión.
- Que una persona mayor se trabe en el registro o en un texto legal incomprensible.
- Que datos de salud salgan en notificaciones, reportes de errores o exportaciones sin seudonimizar.

## 3. Decisiones tomadas

| Tema | Decisión | Alternativas descartadas |
| --- | --- | --- |
| Plataforma del piloto | Android, APK por enlace (EAS Build) y actualizaciones automáticas (EAS Update) | iPhone: requiere cuenta de pago de Apple |
| Registro | La persona empieza a usar la app y registra su **correo**, confirmado con código de 6 dígitos. Sin contraseña. Al cambiar de celular entra con correo + código | SMS (≈0.15 USD por mensaje), cuenta invisible sin correo (riesgo de perder acceso), sin nube |
| Envío de correos | Resend (nivel gratuito) como SMTP de Supabase | SMTP por defecto de Supabase (pocos correos por hora) |
| Base de datos | **Supabase gratis** por ahora. SQL estándar de PostgreSQL para poder migrar | Plan Pro (25 USD/mes) — se revisa después |
| Responsable de los datos | **Araliz López Pintor** (provisional), partiendo del aviso que ya usa con pacientes | — |
| Nombre | **Tulipán: Parkinson día a día** · `mx.tulipan.app` | Acompaña, Día a Día, Mi Ritmo, Andar |
| Cuestionarios visibles | Ánimo diario (un toque) · **GDS-15** mensual (dominio público, validada en México) · **PAS** quincenal (gratis uso no comercial, citando autores) | PDQ-8/39 (licencia Oxford), Zarit (licencia Mapi), PHQ-9 (poco sensible en Parkinson y pregunta de suicidio sin protocolo) |
| Aprende | Fuentes confiables con enlace; primero el podcast Resignificando el Parkinson MX, con episodios automáticos | Esconder la pestaña |
| Cuestionarios ocultos | **WOQ-19** (fin de efecto) y espacio para cuestionario de cuidadores: preparados en código, no se muestran hasta tener permiso | — |
| Resultados de cuestionarios | Nunca diagnóstico. Si el puntaje pasa el corte publicado: "Coméntelo con su médico" | — |
| Forma de trabajo | Sesión central que escribe specs + una sesión y rama por spec, por olas (sección 6) | Una sesión con subagentes; agentes en la nube (más adelante) |

## 4. Restricciones

- Constitución completa (accesibilidad, privacidad, no borrar, sin internet, provisional).
- LFPDPPP 2025: datos de salud = sensibles → consentimiento **expreso**; derechos ARCO; transferencia
  internacional (Supabase no tiene región en México) declarada en el aviso.
- Supabase gratis: se pausa tras 7 días sin actividad y no tiene respaldos → tarea programada que lo mantiene
  activo y respaldo semanal cifrado.
- Expo SDK 58. Los avisos push requieren build propio (no Expo Go).
- Español de México, trato de "usted".

## 5. Specs de la 1.0, por olas

Los números 002, 003, 005, 006 y 007 ya existían como pendientes y se reutilizan.

### Ola 0 — Preparar la casa (en fila)

**011 Preparación para agentes**
- Dividir `src/data/repositorio.ts`, `esquema.ts` y `semilla.ts` por tema (dosis, off, cuestionarios,
  acompañantes, contenido…) sin cambiar comportamiento. Es el punto donde más chocarían los agentes.
- ESLint (config de Expo) y GitHub Actions: `typecheck`, `lint` y `test` en cada PR.
- `docs/agentes.md`: protocolo de sesión (sección 6), plantilla de PR, reglas de archivos compartidos.
- Tablero en `specs/README.md` con estado, ola, dependencias y responsable de cada spec.

**012 Identidad**
- Nombre "Tulipán", subtítulo "Parkinson día a día", `mx.tulipan.app`, ícono y pantalla de inicio con el tulipán.
- Reemplazar "[Nombre de la app]" y "(demo)" en toda la app.

### Ola 1 — Base de datos real (005a → 005b → 005c)

**005a Supabase: esquema y seguridad**
- Migraciones PostgreSQL en `supabase/migrations` a partir del esquema local.
- `puede_ver` / `puede_registrar` y Row Level Security en cada tabla de salud.
- Disparadores: `registrado_por`, `fuente`, verificación de `paciente_id` contra la tabla padre, `bitacora_acceso`.
- Función para validar invitaciones (huella, 48 horas, un solo uso).
- Pruebas de las reglas de acceso (las mismas situaciones de `tests/permisos.test.ts`).
- Tarea programada de "mantener activo" y respaldo semanal cifrado.

**005b Registro con correo y fin de la demo**
- Supabase Auth con código por correo (Resend). Primer uso → datos → correo → código.
- Entrar en otro celular con correo + código. Acompañante: registro + código de invitación.
- Quitar María, Juan, Laura, Rosa, el selector de historias y "reiniciar demo". La semilla ficticia queda solo para pruebas.

**005c Sin internet y sincronización**
- SQLite local sigue siendo la fuente para la pantalla; cola de envío para lo registrado sin conexión.
- Bajada por `actualizado_en`. Como los registros clínicos solo se agregan, el conflicto es raro; reglas
  explícitas para los pocos datos que se editan (perfil, horarios).
- Indicador discreto de "pendiente de enviar". Recordatorios y registro de dosis nunca esperan a la red.

### Ola 2 — Funciones (2 o 3 en paralelo)

**013 Legal** — aviso de privacidad integral con Araliz López Pintor como responsable (provisional),
consentimiento de uso separado del de investigación, versión y fecha en `documento_legal`, pantalla de
derechos ARCO. Cancelación = bloqueo y después anonimización (la constitución prohíbe borrar físicamente).
Incluye investigación de la LFPDPPP 2025 y su reglamento. Revisión de abogado antes del piloto.

**002 Ánimo** — diario de un toque; GDS-15 mensual y PAS quincenal como JSON en `src/config/cuestionarios`,
con citas a las fuentes; cálculo del puntaje; mensaje "coméntelo con su médico" según el corte publicado.

**003 Síntomas** — WOQ-19 y espacio para un cuestionario de cuidadores preparados y ocultos (bandera).

**022 Medicamentos y especialidades propios** (observación de la prueba en Android) — hoy solo se pueden
elegir medicamentos y especialidades del catálogo, y al terminarse la lista ya no se puede agregar nada. La persona
debe poder escribir un medicamento que no esté (incluidos los que no son de Parkinson) y una especialidad o médico
que no estén. Primero ampliar el catálogo con los medicamentos de Parkinson comunes en México (búsqueda por nombre
genérico o comercial); "Otro" con texto libre como salida. Lo escrito queda ligado al paciente, no al catálogo
general, y se marca para que el 007 lo trate aparte (texto libre puede llevar nombres). Requiere una migración
nueva en Supabase y la versión local del esquema.

**014 Directorio** — contactos iniciales dados por el equipo (abajo), investigación en fuentes oficiales de
Puebla y verificación por teléfono de cada número (fecha en `verificado_en`). **Observación de la prueba en
Android:** el estado hoy es un texto fijo ("Ciudad de México") que parece una lista y no se despliega. Debe ser un
selector real que empiece en Puebla.

| Contacto | Teléfono / sitio |
| --- | --- |
| Casa del Abue (DIF) | 222 242 2515 |
| Hospital Ángeles Puebla | 222 303 6600 |
| Hospital Puebla | 222 594 0600 |
| CHRISTUS MUGUERZA Hospital UPAEP | 222 229 8100 · https://christusmuguerza.com.mx/hospital-upaep/ |
| Clínica Médica UPAEP | https://upaep.mx/csi/clinica-medica |

**015 Avisos reales al acompañante** — notificación push al registrar un off (Expo Push + función de
Supabase). Sin nombre de medicamento ni la palabra Parkinson. Requiere build propio.

**006 Resumen para consulta** — pantalla para mostrar al médico: adherencia, puntualidad, patrón de off,
ánimo y cuestionarios del periodo. Sin interpretaciones.

**020 Aprende** — material de fuentes confiables en español, con su enlace. Empieza con el podcast
**Resignificando el Parkinson MX** (https://www.youtube.com/@resignificandoelparkinsonmx):
- Tarjeta del canal y lista de los episodios más recientes (miniatura, título, fecha), leídos del feed
  público de YouTube (`https://www.youtube.com/feeds/videos.xml?channel_id=UCHXudmvU6djvgN0ZvgCqgHg`).
  Sin llave de Google ni costo; cada episodio nuevo aparece solo.
- La última lista se guarda en el celular: sin internet se ve lo último descargado.
- Un toque abre el episodio en la app de YouTube.
- Las fuentes viven en la tabla `contenido` (catálogo), para agregar otras después sin cambiar código.

### Ola 3 — Investigación y acabado (en paralelo)

**Comité de ética: estudio aprobado** (informado el 31 de diciembre de 2026). Faltan, para integrarlo: nombre del
comité, folio y fecha; el consentimiento aprobado (la app debe mostrar ese texto); título del estudio e investigador
principal; contacto del comité; qué dice sobre testigos o firma; qué datos aprobó exportar. Se pidieron a Araliz el 31 de diciembre de 2026, junto con los textos
legales en Word para su revisión (13 preguntas). Con eso, el
consentimiento entra en la fase B del 013 y el 007 se enciende. Mientras tanto, el interruptor sigue oculto (005b).

**007 Exportación seudonimizada** — solo participantes con consentimiento de investigación vigente; código
seudónimo (HMAC con llave fuera de la base); fechas relativas al inicio; sin nombres, correos ni teléfonos;
edad en rangos; cada exportación queda en `exportacion_investigacion`. **No es anónima** (con la llave se puede
volver a relacionar), y así se describe en los textos legales. El comité ya aprobó el estudio: se enciende cuando la
app muestre el consentimiento con el texto aprobado (fase B del 013); hasta entonces sigue oculto.

**021 Cancelación y anonimización** — derechos ARCO desde la app (pedir copia, corregir, cancelar) y la
operación de anonimización del servidor de la constitución §5, campo por campo según `docs/legal/investigacion.md`
§9.5 (incluye ids de dosis, marcas del sistema y bitácora). El **bloqueo** debe funcionar desde el piloto (005a);
la anonimización corre años después, pero se construye y prueba antes de las tiendas.

**016a/b/c Diseño** — revisión pantalla por pantalla contra la constitución: estados vacíos, errores,
cargando, textos, tamaños, contraste. (a) Hoy y dosis · (b) Tratamiento, calendario y evolución ·
(c) Perfil, acompañantes, registro y primer uso (pendientes menores del 005b, listados en su PR: mensajes de
reenvío, código pegado con texto de más, textos de 14–15 px en consentimiento, "Atrás" en nombre y consentimiento); unificar el tulipán de la app (hoy de línea delgada) con el
ícono de la app (relleno), que generó el spec 012.

**017 Errores y monitoreo** — reporte de fallas (p. ej. Sentry) sin datos de salud ni identificadores.
Incluye una regla de lint que impide a las pantallas (`src/app`, `src/components`) importar
`src/data/repositorio/permisos.ts` o consultar tablas de salud sin pasar por el repositorio (refuerzo de CLAUDE.md, regla 2).

### Ola 4 — Entrega

**018 Distribución** — perfiles de EAS (piloto), APK por enlace, canal de EAS Update, versión visible en
Perfil, guía de instalación para el equipo.

**019 Piloto** — botón "Enviar comentario", lista de verificación antes de salir (abogado revisó, respaldo
probado, reglas de acceso probadas, cuentas de prueba borradas…), guía para el equipo.

### Dependencias

```
011 → 012 → 005a → 005b → 005c ┬→ 013, 002, 003, 014, 006, 020 (paralelo)
                               ├→ 015
                               └→ 007, 016a/b/c, 017 → 018 → 019
```
013 (legal) puede empezar su investigación y redacción en paralelo desde la ola 1: no toca código hasta integrar.

## 6. Cómo trabajan los agentes

**Sesión central** (planeación): escribe y actualiza specs, el tablero y este documento. No implementa.

**Sesión por spec** (implementación):
1. Se abre en una copia de trabajo propia (`superpowers:using-git-worktrees`), rama `spec/NNN-nombre`.
2. Mensaje de arranque: *"Implementa el spec NNN. Lee CLAUDE.md, docs/constitucion.md, docs/agentes.md y specs/NNN-*/spec.md."*
3. `superpowers:writing-plans` → `plan.md` en la carpeta del spec.
4. `superpowers:executing-plans` (o `subagent-driven-development` si el spec es grande).
5. `npm run typecheck`, `npm run lint`, `npm test`; prueba en pantalla con `browser-automation` cuando aplique.
6. `superpowers:requesting-code-review`, luego `superpowers:finishing-a-development-branch` → PR.
7. Actualiza el estado del spec en `specs/README.md`.

**Reglas**
- En paralelo solo specs que no tocan los mismos archivos (el tablero lo indica).
- Migraciones de base numeradas por spec; nunca editar una migración ya integrada.
- Si un spec descubre algo que cambia otro spec, lo anota en el PR y la sesión central lo resuelve.
- Toda decisión de especialista o abogado se marca **provisional**.

## 7. Costos

| Concepto | Piloto |
| --- | --- |
| Supabase | Gratis (riesgo de pausa mitigado; sin respaldos propios) |
| Resend | Gratis (nivel gratuito) |
| EAS Build / Update | Nivel gratuito (builds limitados al mes) |
| Monitoreo de errores | Nivel gratuito |
| Después: Play Store / App Store | 25 USD una vez / 99 USD al año |

## 8. Pendientes de decidir

- Quién del equipo verifica por teléfono el directorio.
- Abogado que revisa el aviso de privacidad antes del piloto (lista en `docs/legal/revision-abogado.md`).
- **Antes del piloto:** quién queda a cargo de los datos bloqueados y del servidor al terminar el proyecto
  (el bloqueo dura 5 años después del cierre). Recomendado: una institución, no una persona; ligado a la duda 7
  (quién es el responsable).
- Datos del responsable para el aviso: domicilio y correo ARCO, de preferencia institucionales (el repositorio
  es público).
- Permiso de uso del WOQ-19.
- Cortes de GDS-15 y PAS a usar para el mensaje "coméntelo con su médico" (se proponen los publicados).
