# Resumen para la consulta — plan de implementación

> **Para agentes:** SUB-SKILL REQUERIDO: superpowers:executing-plans (o subagent-driven-development). Los pasos usan casillas (`- [ ]`).

**Meta:** una pantalla, y su PDF, que le muestra al médico en frases cortas con números cómo le ha ido a la persona desde su última cita.

**Arquitectura:** el repositorio junta los datos del periodo (`datosDelResumen`, todo con `exigir(…'ver')`). Una función pura
(`armarResumen`) los vuelve secciones de texto. La pantalla y el PDF pintan **el mismo** objeto, así lo que dice uno lo dice el otro.
Las notas para el médico van en una tabla nueva, `nota_consulta`, donde solo se agrega: se muestra la más reciente.

**Tecnología:** Expo SDK 58, expo-router, SQLite local (sql.js en pruebas), Supabase (Postgres + pgTAP), expo-print y expo-sharing (nuevos).

**Spec:** `specs/006-resumen/spec.md`

## Decisiones tomadas con la coordinadora (1 de enero de 2027)

- **Notas:** tabla nueva `nota_consulta`, solo agregar (la cita es registro clínico: en el servidor solo cambia `eliminado_en`).
- **PDF:** expo-print + expo-sharing. Son nativos: hace falta un APK nuevo para probarlo en el celular.
- **Girar el celular:** no por ahora. Queda como pendiente en el spec y en el PR.
- **Texto libre con datos de salud:** como el 022 con los medicamentos propios, la migración comenta que la exportación (007)
  no incluye `nota_consulta.texto` y que la anonimización (021) lo vacía; se agrega a `specs/021-derechos-arco/spec.md` punto 7.
- **El PDF no se queda en el celular:** se borra al terminar de compartir, al cancelar o si falla (con prueba).
- **Número de migración:** el 015 trabaja al mismo tiempo; la sesión que se integre segunda renumera (docs/agentes.md §3).

## Restricciones globales

- Texto ≥ 16 px (cuerpo 18 px), toques ≥ 56 px, solo toques simples; ningún estado solo con color.
- Todo dato de salud pasa por `exigir(db, usuarioId, pacienteId, 'ver' | 'registrar')`; la pantalla nunca calcula `registrado_por`.
- Nunca borrar: la nota nueva se agrega; no hay `UPDATE` de texto.
- Español de México, "usted", frases cortas. Colores y letra solo de `src/theme`. Fechas con `src/lib/fechas.ts`.
- **Sin interpretaciones:** nada de "va mejor", "está mal", semáforos ni "depresión". Poco dato: `Hay pocos registros en este periodo.`
- Sin datos de acompañantes: solo el conteo "N tomas las registró un acompañante", sin nombres.
- Migración **0009** y versión local **13** (si spec 015 las toma antes, renumerar justo antes del PR).
- `package.json` y `src/components/formulario.tsx` son compartidos: cambios mínimos, mencionados en el PR.

## Enfoque de revisión

1. **La cita de hoy no es "la última cita":** el día de la consulta la cita ya pasó a las 10:05. "Desde mi última cita" toma la más reciente **de un día anterior a hoy**.
2. **Dosis que aún no tocan:** una toma programada más tarde hoy no cuenta como omitida (usar `calcularAdherencia(…, ahora)`).
3. **Lo deshecho no cuenta:** tomas, off, citas y notas con `eliminado_en` no aparecen.
4. **Sin ningún dato:** cada sección dice su frase de "pocos registros" o "no hay…"; nunca `NaN`, `undefined` ni `—`.
5. **Texto libre en el PDF:** una nota con `<`, `&` o comillas se escapa; el HTML no pide nada de internet.

---

### Task 1 (tarea 1): tabla `nota_consulta` en el celular y en la nube

**Archivos:**
- Modificar: `src/data/esquema/versiones.ts` (ESQUEMA_V13), `src/data/esquema/index.ts` (exportarlo, `TABLAS` pasa a 25),
  `src/data/repositorio/arranque.ts` (`VERSION_ACTUAL = 13`, correr ESQUEMA_V13 igual que V11/V12),
  `src/data/repositorio/vaciado.ts` (`nota_consulta` en `DE_PACIENTE` antes de `cita`; `nota_consulta.registrado_por` en `MENCIONES`),
  `src/data/nube/tablas.ts` (después de `cita`: `t('nota_consulta', 'notas para el médico', 'id, paciente_id, cita_id, texto, registrado_por')`)
- Crear: `supabase/migrations/0009_notas_consulta.sql`, `supabase/tests/13_notas_consulta.test.sql`
- Modificar pruebas: `tests/esquema.test.ts` (25 tablas), `supabase/tests/01_estructura.test.sql` (lista y "25 tablas"),
  `supabase/tests/07_politicas.test.sql` (`('nota_consulta', '''eliminado_en''')` y bitácora con 12 tablas)

**Interfaces:**
- Produce: tabla local y remota `nota_consulta (id, paciente_id, cita_id NULL, texto NOT NULL, registrado_por, creado_en, actualizado_en, eliminado_en)`.

SQL local (`ESQUEMA_V13`):

```sql
CREATE TABLE IF NOT EXISTS nota_consulta (
  id             TEXT PRIMARY KEY,
  paciente_id    TEXT NOT NULL REFERENCES paciente(id),
  cita_id        TEXT REFERENCES cita(id),            -- nula si no había próxima cita
  texto          TEXT NOT NULL,                       -- '' = la persona borró sus notas
  registrado_por TEXT REFERENCES usuario(id),${comunes}
);
CREATE INDEX IF NOT EXISTS ix_nota_consulta ON nota_consulta (paciente_id, cita_id, creado_en);
```

Migración 0009: `alter table public.cita add constraint cita_id_paciente unique (id, paciente_id)`; tabla con `id uuid`,
`texto text not null check (char_length(texto) <= 2000)`, `foreign key (cita_id, paciente_id) references public.cita (id, paciente_id)`,
comentario en `texto` como el de `medicamento.nombre_generico` en 0005 ("Texto libre con datos de salud y quizá nombres: no se exporta (spec 007) y se vacía al anonimizar (spec 021)."), índice
`ix_nota_consulta_cambios (paciente_id, actualizado_en)`, disparadores `t1_autoria` (`interno.autoria()`),
`t2_solo_columnas('eliminado_en')`, `t5_bitacora`, `t9_marcas_de_tiempo`; RLS, `grant select, insert, update … to authenticated`
y las políticas `ver` / `registrar` / `cambiar` iguales a las de `cita` en 0002.

- [ ] **Paso 1: pruebas que fallan.** `tests/esquema.test.ts`: `TABLAS` tiene 25 y una base nueva tiene `nota_consulta`.
  En `tests/arranque.test.ts`: una base en versión 12 sube a 13 y gana `nota_consulta` sin perder citas.
  `tests/vaciado.test.ts` ya recorre `TABLAS`: con la tabla nueva debe seguir vaciándola.
- [ ] **Paso 2:** `npm test -- esquema arranque vaciado` → FALLA.
- [ ] **Paso 3:** esquema, arranque, vaciado y tablas de sincronización como arriba.
- [ ] **Paso 4:** `npm test -- esquema arranque vaciado bajar sincronizar` → PASA.
- [ ] **Paso 5: pgTAP** `13_notas_consulta.test.sql` (personas de `comun/personas.psql`):
  - la paciente agrega una nota y la base pone `registrado_por` = su id aunque mande otro;
  - acompañante `solo_ver` la ve, pero su `insert` da `42501`; alguien sin vínculo no ve ninguna fila;
  - `update nota_consulta set texto = 'x'` da `42501`; `set eliminado_en = now()` sí se puede;
  - una nota con la cita de otro paciente da `23503`; texto de 2001 caracteres da `23514`.
- [ ] **Paso 6:** migración 0009 y ajustes de 01 y 07. Supabase local **aparte** (ver Tarea 6):
  `npx supabase@3.8.0 test db --workdir <copia>` → todas PASAN.
- [ ] **Paso 7:** agregar `006 (\`nota_consulta.texto\`)` a la lista de campos del punto 7 de `specs/021-derechos-arco/spec.md`.
- [ ] **Paso 8:** commit `006: tabla nota_consulta (celular, nube y pruebas)`.

### Task 2 (tarea 2): repositorio del resumen

**Archivos:**
- Crear: `src/data/repositorio/resumen.ts`; reexportar en `src/data/repositorio/index.ts`
- Crear: `tests/resumen.test.ts` (parte de repositorio; usa `crearDbDemo` y el mock de `expo-crypto` de `tests/off.test.ts`)

**Interfaces:**
- Consume: `exigir`, `bitacora` (permisos.ts), `registrarFila` (cola.ts), `localAhora`, `dosisEnRango`, `resumenOff`,
  `tratamientoActual`, `citasProximas`, `serieAnimo`; `periodoDe`, `periodoInicial`, tipos `OpcionPeriodo`, `DatosResumen` (Tarea 3).
- Produce:
  - `ultimaCitaPasada(db, usuarioId, pacienteId): Promise<string | null>` — `fecha_hora` de la cita más reciente **con fecha anterior a hoy**, sin `eliminado_en`.
  - `notaConsulta(db, usuarioId, pacienteId, citaId: string | null): Promise<string | null>` — la más reciente de esa cita
    (`cita_id IS ?`); si es de una cita y no hay, la más reciente sin cita. `exigir 'ver'`.
  - `guardarNotaConsulta(db, usuarioId, pacienteId, citaId: string | null, texto: string): Promise<string>` — `exigir 'registrar'`,
    recorta espacios, máximo 2000 caracteres (si no, `Error('Las notas pueden tener hasta 2000 letras')`), la cita debe ser del
    paciente, agrega fila con `registrado_por` = usuarioId y `bitacora(…'crear', 'nota_consulta', id)` en una transacción.
  - `datosDelResumen(db, usuarioId, pacienteId, opcion: OpcionPeriodo | null): Promise<DatosResumen>` — `exigir 'ver'`;
    `opcion` nula = `periodoInicial(ultimaCita)`. Escalas: aplicaciones de `gds-15` y `pas` del periodo, `fuente = 'paciente'`.

- [ ] **Paso 1: pruebas que fallan** (`describe('resumen: datos')`), con María de la demo y fechas relativas a hoy:
  - `ultimaCitaPasada`: con citas ayer-10 días y hoy a primera hora, devuelve la de hace 10 días; una cita eliminada no cuenta.
  - `datosDelResumen(…, 'semana')` trae solo dosis y off de los últimos 7 días; con `'mes'` trae más.
  - Acompañante `solo_ver` (crear vínculo `solo_ver` con otro usuario): `datosDelResumen` funciona; `guardarNotaConsulta` lanza `AccesoDenegado`.
  - Usuario sin vínculo: `datosDelResumen` lanza `AccesoDenegado`.
  - `guardarNotaConsulta` dos veces: `notaConsulta` devuelve la segunda y quedan **dos** filas (nada se reemplaza); hay renglón en `cola_envio` con tabla `nota_consulta`.
  - Nota guardada sin cita aparece al pedir la de una cita que no tiene notas.
- [ ] **Paso 2:** `npm test -- resumen` → FALLA.
- [ ] **Paso 3:** implementar `resumen.ts`.
- [ ] **Paso 4:** `npm test -- resumen` → PASA.
- [ ] **Paso 5:** commit `006: repositorio del resumen y notas para el médico`.

### Task 3 (tarea 3): cálculo del resumen (funciones puras)

**Archivos:**
- Crear: `src/features/resumen/calculo.ts`
- Prueba: `tests/resumen.test.ts` (`describe('resumen: cálculo')`)

**Interfaces:**
- Consume: `calcularAdherencia`, `fuePuntual`, `fueTomada` (adherencia/calculo.ts), `duracionLegible`, `PatronOff` (off/patron.ts),
  `INSTRUMENTOS`, `opcionesDePregunta` (cuestionarios/definicion.ts), `fechaISO`, `sumarDias`, `aFecha`, `fechaConAnio`, `nombreMes`.
- Produce:

```ts
export type OpcionPeriodo = 'semana' | 'mes' | 'cita';
export type Periodo = { opcion: OpcionPeriodo; desde: string; hasta: string }; // 'YYYY-MM-DD'; hasta = mañana, exclusivo
export function periodoDe(opcion: OpcionPeriodo, ultimaCita: string | null, hoy: Date): Periodo;
export const periodoInicial = (ultimaCita: string | null): OpcionPeriodo => (ultimaCita ? 'cita' : 'mes');
export type AplicacionEscala = { codigo: string; puntaje: number | null; completadoEn: string };
export type DatosResumen = {
  paciente: string; periodo: Periodo; ultimaCita: string | null;
  tratamiento: Tratamiento[]; dosis: DosisDetalle[]; offs: string[]; patron: PatronOff | null;
  animo: { fecha: string; valor: number }[]; escalas: AplicacionEscala[];
  proximaCita: Cita | null; nota: string | null;
};
export type Seccion = { titulo: string; lineas: string[] };
export type ResumenConsulta = { titulo: string; periodo: string; secciones: Seccion[] };
export const POCOS = 'Hay pocos registros en este periodo.';
export function armarResumen(d: DatosResumen, ahora: string): ResumenConsulta; // ahora 'YYYY-MM-DDTHH:MM'
```

`periodoDe`: semana = hoy − 6 días; mes = hoy − 29; cita = fecha de `ultimaCita` (sin ella, como mes). `titulo` =
`Resumen para la consulta · ${paciente}`; `periodo` = `Del ${fechaConAnio(desde)} al ${fechaConAnio(hoy)}`.

Secciones, en este orden y con este texto (`n` en singular cuando vale 1):

| Sección | Líneas |
| --- | --- |
| `Tratamiento actual` | Los de Parkinson: `${medicamento}[ ${presentacion}] · ${cantidad} ${unidad} · ${horas}` con horas `8:00, 14:00, 20:00` (sin cero inicial). Sin ninguno: `No hay medicamentos para el Parkinson registrados.` |
| `Otros medicamentos` | Igual; la sección solo aparece si hay alguno. |
| `Tomas` | Sin dosis pasadas: `POCOS`. Si no: `Tomó ${tomadas} de ${programadas} dosis.` · `${puntuales} a tiempo (dentro de 30 minutos de su hora).` · si hay más de un medicamento, una por cada uno: `${medicamento}[ ${presentacion}]: tomó ${t} de ${p} · ${a} a tiempo` · si hay registros con `fuente = 'observado'`: `${n} tomas las registró un acompañante.` |
| `Momentos off` | Sin off: `No hay momentos off registrados en este periodo.` Si no: `${n} momentos off registrados.` · `Por la mañana (6 a 12 h): a · Por la tarde (12 a 19 h): b · Por la noche (19 a 6 h): c` · con patrón: `La mitad, entre ${p25} y ${p75} después de una toma para el Parkinson.` y `Tiempo más común (mediana): ${mediana}.`; sin patrón: `Hay pocos registros para calcular el tiempo desde la toma.` |
| `Ánimo` | Diario: sin días → `POCOS`; si no `Días buenos: a · Regulares: b · Difíciles: c (${dias} días con registro).` (valor redondeado: 4–5 bueno, 3 regular, 1–2 difícil; **provisional**, comentario en el código). Escalas, una por aplicación y en orden de fecha: `${siglas}: ${puntaje} de ${maximo}, el ${día} de ${mes}.` (siglas `GDS-15` y `PAS`; `maximo` = suma del valor más alto de cada pregunta de su config: 15 y 48). Ninguna: `No contestó el GDS-15 ni el PAS en este periodo.` |

- [ ] **Paso 1: pruebas que fallan** con datos armados a mano (sin base):
  - `periodoDe('semana', null, new Date(2027, 0, 20))` → `{ desde: '2027-01-14', hasta: '2027-01-21' }`; `'cita'` con `'2027-01-05T10:00'` → desde `'2027-01-05'`; `'cita'` sin cita = mes.
  - 56 dosis pasadas de Levodopa (8 días × 7), 52 tomadas, 48 a tiempo, 12 con `fuente: 'observado'`, y una dosis a las 23:59 de hoy sin registro → líneas `Tomó 52 de 56 dosis.`, `48 a tiempo (dentro de 30 minutos de su hora).`, `12 tomas las registró un acompañante.`
  - Con una segunda medicina aparecen las líneas por medicamento; con una sola, no.
  - Off a las 7:00, 10:30, 13:00, 15:00, 21:00 y patrón `{p25: 180, p75: 240, mediana: 200}` → `5 momentos off registrados.`, `… mañana (6 a 12 h): 2 · … tarde (12 a 19 h): 2 · … noche (19 a 6 h): 1`, `La mitad, entre 3 h y 4 h después de una toma para el Parkinson.`
  - Ánimo `[5, 4, 3, 2, 1, 4.4]` → `Días buenos: 3 · Regulares: 1 · Difíciles: 2 (6 días con registro).`; GDS-15 6 el 10 de enero → `GDS-15: 6 de 15, el 10 de enero.`; PAS → `de 48`.
  - Datos vacíos: cada sección trae su frase de vacío y ninguna línea contiene `NaN`, `undefined` ni `null`.
  - **Palabras de interpretación:** con los datos llenos y con los vacíos, ninguna palabra de todos los textos (titulo, periodo, títulos y líneas, en minúsculas y partido por lo que no es letra) está en
    `['mejor', 'mejoró', 'peor', 'empeoró', 'bien', 'mal', 'estable', 'bajó', 'subió', 'normal', 'anormal', 'depresión', 'depresivo', 'ansiedad', 'ansioso', 'grave', 'preocupante', 'riesgo', 'alerta', 'bueno', 'buena', 'baja', 'alta']`.
- [ ] **Paso 2:** `npm test -- resumen` → FALLA.
- [ ] **Paso 3:** implementar `calculo.ts`.
- [ ] **Paso 4:** `npm test -- resumen` → PASA.
- [ ] **Paso 5:** commit `006: cálculo del resumen, sin interpretaciones`.

### Task 4 (tarea 4): PDF sin internet

**Archivos:**
- Instalar: `npx expo install expo-print expo-sharing` (antes, leer https://docs.expo.dev/versions/v58.0.0/sdk/print/ y …/sharing/ y …/filesystem/)
- Crear: `src/features/resumen/pdf.ts` (puro), `src/features/resumen/compartir.ts`
- Prueba: `tests/resumen.test.ts` (`describe('resumen: PDF')`)

**Interfaces:**
- Consume: `ResumenConsulta` (Tarea 3), `colores` de `src/theme`, `preguntar`/`avisar` de `src/lib/avisar.ts`.
- Produce:
  - `htmlDelResumen(r: ResumenConsulta, nota: string | null, generado: Date): string` — HTML completo con `<meta charset="utf-8">`, CSS en línea,
    letra de 14 pt o más, mismos títulos y líneas en el mismo orden; al final `Notas para el médico` si la nota no está vacía y el pie
    `Hecho con Tulipán el ${fechaConAnio(generado)}. Solo muestra lo que se registró en la app.` Todo texto se escapa (`& < > " '`).
  - `compartirResumen(r: ResumenConsulta, nota: string | null): Promise<void>` — primero
    `preguntar('Enviar como PDF', 'Este documento tiene datos de su salud. Compártalo solo con su médico.', 'Enviar', 'Cancelar')`;
    en web `Print.printAsync({ html })`; en el celular `Print.printToFileAsync({ html })` y `Sharing.shareAsync(uri, { mimeType: 'application/pdf', UTI: 'com.adobe.pdf', dialogTitle: 'Enviar resumen' })`.
    El archivo se borra siempre en un `finally` (`new File(uri).delete()` si `exists`): después de compartir, si la persona cierra el menú
    sin elegir o si algo falla. `shareAsync` termina cuando la persona vuelve a la app (Android) o se cierra el menú (iOS).
    Para probarlo sin módulos nativos, la lógica va en `compartirCon(dep: { preguntar, imprimir, compartir, borrar }, r, nota)`
    y `compartirResumen` solo le pasa los módulos reales.

- [ ] **Paso 1: pruebas que fallan:** cada título y cada línea de `armarResumen` (datos llenos) aparece escapada en el HTML y en orden;
  una nota `<b>Dosis & "hora"</b>` aparece como `&lt;b&gt;Dosis &amp; &quot;hora&quot;&lt;/b&gt;`; sin nota no sale `Notas para el médico`;
  el HTML no contiene `http`, `src=`, `@import` ni `url(` (no pide nada de internet).
  `compartirCon` con dependencias falsas: (a) compartir bien → `borrar` se llamó con el uri; (b) `compartir` lanza error → también se borró
  y el error sale; (c) la persona dice "Cancelar" en la confirmación → no se imprime ni se comparte nada.
- [ ] **Paso 2:** `npm test -- resumen` → FALLA.
- [ ] **Paso 3:** instalar, implementar `pdf.ts` y `compartir.ts`.
- [ ] **Paso 4:** `npm test -- resumen` y `npm run typecheck` → PASAN.
- [ ] **Paso 5:** commit `006: resumen en PDF armado en el celular`.

### Task 5 (tarea 5): pantalla y accesos

**Archivos:**
- Crear: `src/app/resumen.tsx`
- Modificar: `src/app/(tabs)/evolucion.tsx` (el botón "Generar reporte para mi médico" pasa a `Resumen para mi consulta` / `Resumen para la consulta` → `router.push('/resumen')`),
  `src/app/(tabs)/hoy.tsx` (en la tarjeta de la próxima cita, si `fecha_hora` es de hoy: `Enlace` con el mismo texto a `/resumen`),
  `src/components/formulario.tsx` (`Campo` gana `multiline?: boolean`: alto mínimo 120, texto arriba)

**Interfaces:**
- Consume: `datosDelResumen`, `guardarNotaConsulta`, `notaConsulta` (Tarea 2), `armarResumen`, `periodoInicial`, `OpcionPeriodo` (Tarea 3), `compartirResumen` (Tarea 4), `useDatos`, `useSesion`.

Pantalla, de arriba abajo (siguiendo `src/app/directorio.tsx` para encabezado y regreso):
`InsigniaQuien`; `Titulo` (paciente: `Resumen para mi consulta`; acompañante: `Resumen para la consulta de ${nombre}`); `Secundario` con el periodo;
tres `FilaOpcion` (`Últimos 7 días`, `Últimos 30 días`, `Desde mi última cita` / `Desde la última cita`, esta solo si hay cita anterior);
cada sección con `Etiqueta` y sus líneas en `Cuerpo` (18 px); `Notas para el médico`: quien puede registrar ve `Campo multiline opcional`
y `Boton` secundario `Guardar notas` (al guardar: `avisar('Notas guardadas', 'Las verá aquí y en el PDF.')`); quien solo ve, el texto o `Sin notas.`;
al final `Boton` `Enviar como PDF`. Sin colores de semáforo ni gráficas.

- [ ] **Paso 1:** pantalla y accesos.
- [ ] **Paso 2:** `npm run typecheck && npm run lint && npm test` → PASAN.
- [ ] **Paso 3:** revisar en el navegador con `browser-automation` (Evolución → Resumen; cambiar periodo; guardar nota; "Enviar como PDF" abre la impresión); guardar capturas en el scratchpad para el PR.
- [ ] **Paso 4:** commit `006: pantalla del resumen para la consulta`.

### Task 6 (tarea 6): cierre

- [ ] **Supabase local aparte:** copiar `supabase/` a `$SCRATCHPAD/supa006/supabase`, cambiar ahí `project_id` a `tulipan-006` y cada puerto
  (+100), `npx supabase@3.8.0 db start --workdir $SCRATCHPAD/supa006` y `test db`; al terminar `stop --workdir …`. No tocar `supabase/config.jsonc`.
- [ ] `superpowers:requesting-code-review` y corregir.
- [ ] Marcar criterios en `specs/006-resumen/spec.md` (girar el celular queda pendiente) y el tablero `specs/README.md`.
- [ ] Integrar `main`; si 0009 o la versión 13 ya están tomadas, renumerar y repetir pruebas.
- [ ] `superpowers:finishing-a-development-branch`: PR con capturas y "Notas para otros specs":
  007 no exporta `nota_consulta.texto`; 021 lo vacía al anonimizar (ya anotado en su spec; falta `docs/legal/investigacion.md` §9.5, que es del abogado);
  016 revisar Evolución, que todavía tiene frases como "mejoró"; APK nuevo por expo-print y expo-sharing; migración 0009 antes del APK.
