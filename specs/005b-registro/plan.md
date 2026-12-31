# Spec 005b — Registro con correo y fin de la demo · Plan de implementación

> **Para agentes:** usar superpowers:executing-plans. Los pasos usan casillas (`- [ ]`).

**Meta:** la persona se registra con su correo y un código de 6 dígitos, y la app deja de sembrar y mostrar la demo.

**Arquitectura:** la pantalla sigue leyendo solo SQLite local. Un módulo `src/data/nube/` envuelve Supabase
(Auth, filas `usuario`/`paciente`/`consentimiento`, `canjear_invitacion`). Sus funciones reciben el cliente como
parámetro y se prueban con un cliente simulado. Al entrar, la cuenta de la nube se copia a la base local
(`guardarCuentaLocal`) y la sesión local usa el id de Supabase Auth como `usuario.id`.

**Tecnología:** `@supabase/supabase-js` 2.x, `expo-secure-store` (sesión en el celular), Expo Router, sql.js en pruebas.

**Spec:** `specs/005b-registro/spec.md`

## Decisiones tomadas sin respuesta de la persona (van en el PR)

1. **Nombre:** pantalla nueva `registro/nombre` ("¿Cómo le gusta que le llamen?") **después** del aviso.
   La cuenta (`usuario`, `paciente`, consentimientos) se crea en la nube al terminar esa pantalla.
2. **Base de la demo:** archivo nuevo `tulipan.db` (web: clave `tulipan-db`). El archivo de la demo
   (`parkinson-demo.db` / `parkinson-demo-db`) se borra al abrir: solo tiene datos ficticios.
3. **Pruebas manuales y capturas:** Supabase local (Docker + Mailpit). No se envía ningún correo real.
4. **Sesión en el celular:** `expo-secure-store` en trozos de 1800 caracteres (la guía de Expo usa
   `expo-sqlite/localStorage`, que no cifra). En web, `localStorage`.
5. **Cerrar sesión no vacía la base local:** en 005b nada se sube todavía; vaciarla perdería registros. Lo resuelve 005c.
6. **Sin internet al abrir:** el usuario activo se guarda aparte (`tulipan.usuario`); la app entra con la base local
   aunque Supabase no pueda renovar la sesión.
7. El interruptor de investigación de la pantalla de consentimiento se deja como está (el spec pide la pantalla
   actual). `docs/legal/consentimiento-investigacion.md` dice que no debe mostrarse antes del comité: nota para 013.

## Restricciones globales

- Texto ≥ 16 px (cuerpo 18), toques ≥ 56 px, solo toques simples, estado con color + ícono + texto.
- Campo de código: 56 px de alto, dígitos ≥ 28 px; pegar funciona; "Reenviar código" a los 60 s.
- Código de 6 dígitos que vence en **10 minutos** (`otp_expiry` 600, `max_frequency` "60s").
- Asunto del correo: "Su código para entrar a Tulipán". Texto: "Su código para entrar a Tulipán es 123456.
  Vence en 10 minutos. Si usted no lo pidió, ignore este correo." + "Nadie del equipo de Tulipán se lo pedirá."
- Llave: `EXPO_PUBLIC_SUPABASE_URL` y `EXPO_PUBLIC_SUPABASE_ANON_KEY` (publicable `sb_publishable_…`). Nunca `service_role`.
- Español de México, "usted", frases cortas. Colores y fuentes solo de `src/theme`.
- Nunca datos reales en pruebas ni capturas.

## Review Focus

1. **Código pegado con espacios o guion** ("123 456", "123-456"): se aceptan los 6 dígitos.
   → prueba `limpiarCodigo` en Tarea 2.
2. **Código vencido vs. incorrecto:** Supabase responde `otp_expired` en ambos casos; se distingue por el tiempo
   desde el envío (> 10 min = vencido). → prueba en Tarea 2.
3. **Correo con mayúsculas o espacios** ("  Ana@Ejemplo.MX "): se normaliza antes de enviar. → prueba en Tarea 2.
4. **Cuenta a medias** (verificó el correo pero cerró la app antes del nombre): al volver a entrar, `buscarCuenta`
   da `null` y la persona sigue en el registro, no en Hoy. → prueba en Tarea 3.
5. **Abrir sin internet con sesión guardada:** entra con la base local. → prueba de `usuarioActivo` en Tarea 4.

---

### Tarea 1: Base local sin personas ficticias (versión 6)

**Archivos:**
- Crear: `src/data/semilla/base.ts`
- Modificar: `src/data/semilla/{demo,off,index}.ts`, `src/data/repositorio/arranque.ts`,
  `src/data/db/conexion.ts`, `src/data/db/conexion.web.ts`, `src/data/db/tipos.ts` (comentario)
- Crear: `tests/dbDemo.ts`; modificar las pruebas que usaban la demo (`calma`, `off`, `permisos`, `primerUso`, `adherencia` si aplica)
- Prueba: `tests/arranque.test.ts`

**Interfaces:**
- Produce: `sembrarDatosBase(db: Db, hoy?: Date): Promise<void>` — catálogos, cuestionarios, documentos legales
  (`doc-aviso-v1`, `doc-investigacion-v1`, `vigente_desde` '2026-12-30' como en 0004), catálogo de medicamentos,
  contenido, directorio, `estado_motor`, tipos y contenido de calma, y `actualizarCalma`. Idempotente.
- Produce: `sembrarDemo(db: Db, hoy?: Date): Promise<void>` en `semilla/demo.ts` — personas ficticias completas
  (lo que antes hacían v1+v2+v3). Solo pruebas.
- Produce: `crearDbDemo(): Promise<Db>` en `tests/dbDemo.ts` = `crearDbPrueba` + `prepararBase` + `sembrarDemo` + `asegurarDosis` de cada paciente.
- `prepararBase(db)`: versión 0 → `ESQUEMA_V1` + `ESQUEMA_V3` + `sembrarDatosBase`; versiones 1–5 → solo lo
  estructural que falte (`ESQUEMA_V3` si < 3) + `sembrarDatosBase`, sin sembrar personas; ≥ 6 → `cargarInstrumentos`.
  Termina en `PRAGMA user_version = 6`.

- [ ] **Paso 1: prueba que falla** — `tests/arranque.test.ts`:
  - `una base nueva no tiene personas`: tras `prepararBase`, `SELECT COUNT(*) FROM usuario` = 0 y `paciente` = 0;
    `user_version` = 6; `documento_legal` tiene `doc-aviso-v1`; hay filas en `medicamento`, `instrumento`, `estado_motor`.
  - `prepararBase dos veces no duplica nada` (conteo de `medicamento` igual).
  - `una base de la versión 5 no recibe personas nuevas`: crear con `ESQUEMA_V1`+`ESQUEMA_V3`, `user_version = 5`,
    `prepararBase` → 0 usuarios y `user_version` 6.
- [ ] **Paso 2:** `npx jest tests/arranque.test.ts` → falla.
- [ ] **Paso 3:** implementar `base.ts`, separar `sembrarEstadoOff` (lo de personas queda en off.ts), `sembrarDemo`, nueva `prepararBase`.
  Conexiones: `NOMBRE = 'tulipan.db'` y, tras abrir, `SQLite.deleteDatabaseAsync('parkinson-demo.db').catch(() => {})`;
  web: clave `tulipan-db` y `localStorage.removeItem('parkinson-demo-db')`.
- [ ] **Paso 4:** cambiar las pruebas que llamaban `prepararBase` esperando a María por `crearDbDemo()`; actualizar
  las listas de `tests/repositorio.test.ts` (semilla: + `sembrarDatosBase`, `sembrarDemo`).
- [ ] **Paso 5:** `npm test` → todo pasa. Commit "005b: base local sin personas ficticias (versión 6)".

### Tarea 2: Cliente de Supabase y acceso por código

**Archivos:**
- `npx expo install @supabase/supabase-js expo-secure-store`
- Crear: `src/data/nube/cliente.ts`, `src/data/nube/almacenamiento.ts`, `src/data/nube/almacenamiento.web.ts`,
  `src/data/nube/acceso.ts`, `src/data/nube/errores.ts`
- Prueba: `tests/nubeAcceso.test.ts` (cliente simulado: objeto con `auth.signInWithOtp` / `auth.verifyOtp` de `jest.fn`)

**Interfaces:**
- `cliente.ts`: `obtenerNube(): SupabaseClient` — `createClient(url, llave, { auth: { storage: almacenamiento,
  autoRefreshToken: true, persistSession: true, detectSessionInUrl: false } })`, una sola vez; lanza
  `Error('Falta configurar Supabase (.env.local)')` si falta una variable. Registra el `AppState` de la guía de Expo
  (`startAutoRefresh` / `stopAutoRefresh`, fuera de web).
- `almacenamiento.ts`: `{ getItem, setItem, removeItem }` sobre SecureStore en trozos de 1800 caracteres
  (`clave`, `clave.n` = número de trozos, `clave.0…`). Claves solo con `[A-Za-z0-9._-]`.
- `errores.ts`: `type ErrorAcceso = 'sin_internet' | 'codigo_incorrecto' | 'codigo_vencido' | 'demasiados_intentos' | 'correo_invalido' | 'desconocido'`;
  `MENSAJES: Record<ErrorAcceso, { titulo: string; texto: string }>`;
  `clasificarError(e: unknown, opciones?: { enviadoEn?: number; ahora?: number }): ErrorAcceso`.
- `acceso.ts`: `normalizarCorreo(t: string): string`, `correoValido(t: string): boolean`, `limpiarCodigo(t: string): string`,
  `VIGENCIA_CODIGO_MS = 600_000`, `ESPERA_REENVIO_S = 60`,
  `pedirCodigo(c: SupabaseClient, correo: string): Promise<{ ok: true } | { ok: false; error: ErrorAcceso }>` (`shouldCreateUser: true`),
  `confirmarCodigo(c, correo, codigo, enviadoEn: number): Promise<{ ok: true; authId: string; correo: string } | { ok: false; error: ErrorAcceso }>`
  (`verifyOtp({ email, token, type: 'email' })`).

- [ ] **Paso 1: pruebas que fallan:**
  - `limpiarCodigo('123 456')` y `limpiarCodigo('123-456')` → `'123456'`; `limpiarCodigo('1234567')` → `'123456'`.
  - `normalizarCorreo('  Ana@Ejemplo.MX ')` → `'ana@ejemplo.mx'`; `correoValido('ana@')` → false.
  - `pedirCodigo` llama `signInWithOtp({ email: 'ana@ejemplo.mx', options: { shouldCreateUser: true } })`.
  - `confirmarCodigo` con error `{ code: 'otp_expired' }` y `enviadoEn` hace 2 min → `codigo_incorrecto`; hace 11 min → `codigo_vencido`.
  - error `{ status: 429 }` o `code: 'over_email_send_rate_limit'` / `'over_request_rate_limit'` → `demasiados_intentos`.
  - `TypeError('Network request failed')` o `{ name: 'AuthRetryableFetchError' }` → `sin_internet`; el texto de
    `MENSAJES.sin_internet` menciona que el registro necesita internet **una sola vez**.
  - éxito → `{ ok: true, authId: 'uuid-1', correo }`.
- [ ] **Paso 2:** `npx jest tests/nubeAcceso.test.ts` → falla.
- [ ] **Paso 3:** implementar. `cliente.ts` no se importa desde `acceso.ts` (solo tipos).
- [ ] **Paso 4:** pasa. Commit "005b: cliente de Supabase y acceso por código".

### Tarea 3: Cuenta en la nube y copia local

**Archivos:**
- Crear: `src/data/nube/cuenta.ts`, `src/data/repositorio/cuenta.ts`
- Modificar: `src/data/repositorio/sesion.ts` (quitar `usuariosDemo`, `UsuarioDemo`, import de `DEMO`), `src/data/repositorio/index.ts`
- Prueba: `tests/cuenta.test.ts`

**Interfaces:**
- `type CuentaNube = { usuario: { id: string; nombre: string; correo: string | null };
  pacientePropio: { id: string; nombre_preferido: string } | null;
  vinculos: { id: string; paciente_id: string; nombre_preferido: string; permiso_codigo: string; parentesco_codigo: string | null; estado_vinculo: string }[];
  consentimientos: { id: string; paciente_id: string | null; tipo_consentimiento_codigo: string; documento_legal_id: string; otorgado: boolean; registrado_en: string }[] }`
- `buscarCuenta(c, authId): Promise<CuentaNube | null>` — `null` si no hay fila en `usuario`. Vínculos activos con el
  nombre del paciente (`paciente` es visible por `puede_ver`).
- `crearCuenta(c, datos: { authId: string; correo: string; nombre: string; rol: 'paciente' | 'acompanante';
  aviso: boolean; investigacion: boolean; aceptadoEn: string }): Promise<CuentaNube>` — inserta `usuario`; si es
  paciente, `paciente` con id de `nuevoId()` y `nombre_preferido` = nombre; consentimiento `aviso_privacidad`
  (`doc-aviso-v1`, `paciente_id` null) y, solo paciente, `investigacion` (`doc-investigacion-v1`). `registrado_en` con zona (ISO `Z`).
  Si `usuario` ya existe (reintento), no falla: usa `upsert` con `ignoreDuplicates`.
- `canjearCodigo(c, codigo): Promise<{ resultado: ResultadoCanje; pacienteId: string | null }>`,
  `ResultadoCanje = 'ok' | 'codigo_invalido' | 'codigo_vencido' | 'codigo_usado' | 'es_su_paciente' | 'demasiados_intentos' | 'sin_internet'`,
  `MENSAJES_CANJE: Record<Exclude<ResultadoCanje,'ok'>, string>`.
- `crearInvitacionNube(c, pacienteId: string, permiso: 'ver_registrar' | 'solo_ver'): Promise<{ codigo: string; expira: string } | { error: 'sin_internet' | 'desconocido' }>`
  — `rpc('crear_invitacion', { paciente_id, permiso })`; el código se muestra como "ABC 234".
- `cerrarSesionNube(c): Promise<void>` — `signOut({ scope: 'local' })`, ignora errores de red.
- Repositorio local: `guardarCuentaLocal(db: Db, cuenta: CuentaNube): Promise<void>` — `usuario` (`id` y `auth_id` = authId),
  paciente propio, pacientes acompañados (solo id y nombre) y vínculos con `INSERT … ON CONFLICT(id) DO UPDATE`;
  consentimientos con `insertar` (mismo id, nunca se sobrescriben).

- [ ] **Paso 1: pruebas que fallan** (cliente simulado con `from(tabla)` que guarda en memoria, y base de `crearDbPrueba`+`prepararBase`):
  - `buscarCuenta` sin fila de usuario → `null` (cuenta a medias, Review Focus 4).
  - `crearCuenta` de paciente inserta 1 `usuario`, 1 `paciente` con `usuario_id` = authId y 2 consentimientos; de acompañante, 0 `paciente` y 1 consentimiento.
  - `guardarCuentaLocal` + `contextoDeUsuario(db, authId)` → un acceso `rol: 'paciente'` con el nombre; repetirla no duplica filas;
    `estadoConsentimiento(db, authId).aviso` = true.
  - Acompañante con un vínculo `ver_registrar` → acceso `rol: 'acompanante'`, `puedeRegistrar: true`.
  - `crearInvitacionNube` con `rpc` que devuelve `[{ codigo: 'ABC234', expira_en: '…' }]` → `codigo` 'ABC 234'.
  - `canjearCodigo` con `rpc` que devuelve `[{ resultado: 'codigo_vencido', paciente_id: null }]` → `codigo_vencido`; error de red → `sin_internet`.
- [ ] **Paso 2:** falla. **Paso 3:** implementar. **Paso 4:** `npm test` pasa (actualizar `PUBLICO_REPOSITORIO`: − `usuariosDemo`, + `guardarCuentaLocal`).
- [ ] **Paso 5:** commit "005b: cuenta en la nube y copia local".

### Tarea 4: Sesión real

**Archivos:**
- Modificar: `src/session/Sesion.tsx`, `src/app/index.tsx`
- Crear: `src/session/usuarioActivo.ts`, `src/features/registro/borrador.tsx`
- Prueba: `tests/usuarioActivo.test.ts`

**Interfaces:**
- `usuarioActivo.ts`: `leerUsuarioActivo(): Promise<string | null>`, `guardarUsuarioActivo(id: string | null): Promise<void>`
  sobre el mismo `almacenamiento` (clave `tulipan.usuario`). Prueba con el almacenamiento simulado (`jest.mock`).
- `ValorSesion` = `{ db, error, contexto, acceso, version, authId: string | null, correoSesion: string | null,
  lista: boolean, activar(cuenta: CuentaNube): Promise<void>, salir(): Promise<void>, elegirPaciente, refrescar }`.
  `activar` = `guardarCuentaLocal` + `guardarUsuarioActivo` + `contextoDeUsuario`. Al abrir: base → usuario activo
  local (sin red) → `getSession()` para `authId` (si falla, se queda la sesión local). `salir` = `cerrarSesionNube`
  + `guardarUsuarioActivo(null)` + limpiar estado; **no** destruye la base. Se quitan `entrar` y `reiniciarDemo`.
  Si falta `.env.local`, `authId` queda null y el error de configuración se muestra solo al pedir código.
- `borrador.tsx`: `ProveedorRegistro` + `useRegistro()` → `{ rol, correo, enviadoEn, aviso, investigacion, aceptadoEn, cambiar(parcial) }`
  en memoria. Envuelve el `Stack` en `_layout.tsx`.
- `index.tsx`: sin `lista` → nada; con `contexto` y sin pacientes → `/unirse`; con `contexto` → `/hoy`;
  con `authId` y sin `contexto` → `/registro/rol`; si no → `/bienvenida`.

- [ ] **Paso 1:** prueba que falla: `guardarUsuarioActivo('u1')` → `leerUsuarioActivo()` = 'u1'; `null` lo borra;
  y la prueba del adaptador: un valor de 4000 caracteres se guarda en 3 trozos y se lee igual; `removeItem` quita todos.
- [ ] **Paso 2:** falla. **Paso 3:** implementar. **Paso 4:** `npm test` y `npm run typecheck` (fallarán las pantallas
  que usan `entrar`/`reiniciarDemo`; se arreglan en la Tarea 5, se puede hacer commit junto con ella).

### Tarea 5: Pantallas del registro y fin de la demo

**Archivos:**
- Crear: `src/app/registro/rol.tsx`, `registro/correo.tsx`, `registro/codigo.tsx`, `registro/nombre.tsx`, `src/components/CampoCodigo.tsx`
- Modificar: `bienvenida.tsx`, `consentimiento.tsx`, `unirse.tsx`, `(tabs)/perfil.tsx`, `off.tsx`, `components/off.tsx`,
  `medicamento/nuevo.tsx`, `cita/nueva.tsx`, `acompanantes.tsx`, `_layout.tsx`
- Borrar: `src/app/entrar.tsx`, `src/features/tratamiento/ejemplos.ts` (mover `HORAS_MEDICAMENTO`/`HORAS_CITA` a `src/features/tratamiento/horas.ts`)

**Flujo y textos:**
- Bienvenida: "Empezar" → `/registro/rol`; "Ya tengo cuenta" → `/registro/correo` (sin rol). Frase de abajo:
  "Sus medicamentos, sus citas y cómo se siente, en un solo lugar." Sin la línea de demostración ni el enlace de código.
- Rol: "¿Quién va a usar la app?" → "Tengo Parkinson" / "Acompaño a alguien" (botones de 56 px o más) → `/registro/correo`.
- Correo: campo `keyboardType="email-address"`, `autoCapitalize="none"`; "Enviar código" → `pedirCodigo`;
  `cambiar({ correo, enviadoEn: Date.now() })` → `/registro/codigo`. Errores con `MENSAJES` en un `Aviso` con ícono.
- Código: "Escriba el código de 6 dígitos que le enviamos a {correo}". `CampoCodigo`: `TextInput` de 56 px, fuente
  28 px, `keyboardType="number-pad"`, `textContentType="oneTimeCode"`, `autoComplete="one-time-code"`, sin
  `maxLength` (limpia con `limpiarCodigo`). "Entrar" se habilita con 6 dígitos. "Reenviar código" deshabilitado
  con cuenta atrás ("Reenviar en 45 s") hasta 60 s. Al confirmar: `buscarCuenta` → si existe, `activar` → `/hoy`
  (o `/unirse` si es acompañante sin pacientes); si no: con `rol` → `/consentimiento`, sin `rol` → `/registro/rol`.
  "Cambiar correo" regresa.
- Consentimiento: sin `contexto` pero con `authId`; `esPaciente` = `rol === 'paciente'`. "Continuar" guarda en el
  borrador (`aviso`, `investigacion`, `aceptadoEn`) → `/registro/nombre`. Sin `authId` → `/bienvenida`; con `contexto` → `/hoy`.
- Nombre: "¿Cómo le gusta que le llamen?" `Campo` + "Continuar" (deshabilitado vacío) → `crearCuenta` → `activar`
  → paciente: `/cuestionario/perfil-inicial?inicio=1`; acompañante: `/unirse`. Errores de red con `MENSAJES.sin_internet`.
- Unirse (acompañante con sesión): "Escriba el código que le compartió la persona" → `canjearCodigo` → `ok`:
  `buscarCuenta` + `activar` + `elegirPaciente(pacienteId)` → pantalla "Ahora acompaña a {nombre}" → "Ir a Hoy".
  Fallos con `MENSAJES_CANJE`. Sin `contexto` → `/bienvenida`.
- Acompañantes (`src/app/acompanantes.tsx`): "crear código" usa `crearInvitacionNube` (así el código existe en la
  nube y se puede canjear); sin internet, `MENSAJES.sin_internet`. La función local `crearInvitacion` queda para pruebas.
- Perfil: quitar el bloque "Demo"; fila "Cerrar sesión" con `confirmar('Cerrar sesión', 'Sus datos quedan
  guardados. Para volver a entrar necesitará su correo.', 'Cerrar sesión', …)` → `salir()` → `/bienvenida`.
- `off.tsx`: quitar la línea "En esta demo…" y el comentario; `components/off.tsx`: comentario sin demo.
- Medicamento: sin ejemplo; `medicamentoId` null y `horas` [] hasta que la persona elija; quitar el `Aviso` de demo
  y el texto "catálogo de ejemplo". Cita: `especialidad`, `enDias`, `hora` en null hasta elegir; médico y lugar vacíos;
  "Guardar" deshabilitado hasta tener especialidad, día y hora.

- [ ] **Paso 1:** implementar pantallas y cambios.
- [ ] **Paso 2:** `npm run typecheck`, `npm run lint`, `npm test` → pasan.
- [ ] **Paso 3:** `grep -rni "demo" src/app src/components` → sin textos visibles (solo nada o comentarios técnicos; preferible nada).
- [ ] **Paso 4:** commit "005b: registro con correo y fin de la demo".

### Tarea 6: Correo, configuración y documentación

**Archivos:**
- Crear: `supabase/plantillas/codigo.html`
- Modificar: `supabase/config.jsonc`, `supabase/README.md`, `.env.example` (comentario: llave publicable `sb_publishable_…`),
  `README.md` si menciona la demo como forma de entrar

- [ ] **Paso 1:** plantilla en español con `{{ .Token }}` grande (≥ 32 px), los textos de Restricciones globales, sin imágenes externas.
- [ ] **Paso 2:** `config.jsonc`: `otp_expiry: 600`, `max_frequency: "60s"`, `template.magic_link` y `template.confirmation`
  con `subject` "Su código para entrar a Tulipán" y `content_path` "./supabase/plantillas/codigo.html".
- [ ] **Paso 3:** `supabase/README.md`: sección "Registro (005b)": panel del proyecto real (Authentication → Sign In / Providers
  y Email Templates: 6 dígitos, 10 min, 60 s, registro con correo activo, anónimo apagado, pegar la plantilla en
  "Magic Link" y "Confirm signup"); tabla de etapas de envío (Supabase integrado → Gmail con contraseña de aplicación
  en Authentication → SMTP → Resend con dominio propio), con la nota de que la contraseña nunca va al repositorio;
  quitar "La app todavía no se conecta".
- [ ] **Paso 4:** commit "005b: plantilla del correo y configuración de acceso".

### Tarea 7: Verificación en el navegador

- [ ] `npx supabase@3.8.0 start` y arrancar la web con las variables en el comando (no se toca `.env.local`):
  `EXPO_PUBLIC_SUPABASE_URL=http://127.0.0.1:54321 EXPO_PUBLIC_SUPABASE_ANON_KEY=<publishable local> npx expo start --web`.
- [ ] Con `browser-automation`: bienvenida → rol → correo (`persona.prueba@ejemplo.test`) → código (leído de Mailpit,
  `http://127.0.0.1:54324`) → consentimiento → nombre → cuestionario → Hoy. Capturas de cada pantalla en `specs/005b-registro/capturas/`.
- [ ] Código incorrecto → mensaje visible. Acompañante: la paciente crea un código en Perfil › Acompañantes y otra
  ventana privada se registra como acompañante y lo canjea.
- [ ] "Ya tengo cuenta" en otra ventana privada con el mismo correo → Hoy.
- [ ] Marcar criterios en `spec.md` y el tablero `specs/README.md`.
