# Spec 015 — Plan de implementación

> Para agentes: se ejecuta con `superpowers:executing-plans`, tarea por tarea. Los pasos usan casillas (`- [ ]`).

**Meta:** que el celular del acompañante suene cuando la persona registra un *off*, sin decir "Parkinson", "off" ni medicamentos.

**Arquitectura:** un disparador anota cada `aviso_acompanante` nuevo en una **bandeja de salida** (`envio_aviso`) con la hora en
que llegó al servidor. Cada 15 s, `pg_cron` revisa si hay algo listo y solo entonces llama (con `pg_net`) a la Edge Function
`enviar-avisos`. La función pide a la base qué avisos mandar (`tomar_avisos`: ya decide espera, deshacer, límite, vínculo y
bloqueo), los manda por Expo Push y anota el resultado. La app registra su token de Expo en `dispositivo` con una función de
la base, y lo suelta al cerrar sesión.

**Por qué así y no un webhook directo:** el aviso y su "deshacer" suben uno tras otro en la misma sincronización. Un envío
inmediato al insertar mandaría el aviso antes de ver el deshacer. La espera de **60 s** (provisional) desde que llega al
servidor resuelve el deshacer y el caso sin internet igual.

**Tecnología:** Postgres (pg_cron, pg_net, Vault), Supabase Edge Functions (Deno), Expo Push, expo-notifications 58.

**Spec:** `specs/015-avisos/spec.md`. Decisiones con la coordinadora (1 ene 2027): el paciente escribe su teléfono en Perfil
(opcional) para que el acompañante pueda llamarle; espera antes de enviar: 1 minuto.

## Restricciones globales

- Notificación: título `Tulipán`; texto `{nombre preferido} avisó que necesita apoyo.` Nunca "Parkinson", "off" ni medicamentos.
- Un aviso por persona (paciente → acompañante) cada **10 minutos**. Espera antes de enviar: **60 s** (provisional).
- Registro del envío sin datos de salud: id del aviso, fechas, estado y códigos de error de Expo (nunca el token ni el texto).
- Canal Android nuevo `avisos-apoyo` con sonido propio (`apoyo.wav`, provisional). Los canales de Android no cambian su
  sonido una vez creados: por eso es un canal nuevo y no `avisos-off`.
- Texto en pantalla sin conexión: "Su acompañante recibirá el aviso cuando haya internet."
- Accesibilidad de CLAUDE.md (16/18 px, 56 px, toques simples), español de México con "usted".
- Migración nueva `0009_avisos_push.sql` (la siguiente libre; renumerar antes del PR si otra sesión la toma).
- `google-services.json` y la llave de FCM nunca en el repositorio.

## Puntos de revisión (lo que el spec no dice y puede fallar)

1. Cerrar sesión sin internet: el token queda activo con la cuenta anterior. Se mitiga: el siguiente que entra en ese celular
   se queda con el token (`registrar_dispositivo` lo quita a la otra cuenta) y la app ignora en primer plano avisos de otra
   cuenta. Prueba pgTAP "el token pasa a la cuenta nueva".
2. Aviso que llega muchas horas tarde (celular sin red todo el día): no se manda si se creó hace más de **12 horas**
   (provisional), queda `vencido`. Prueba pgTAP.
3. La función falla a medio envío: los `tomado` de hace más de 5 min se reintentan, hasta 5 veces. Prueba pgTAP.
4. Dos *off* en el mismo lote de la función: solo suena el primero. Prueba pgTAP (`limitado`).
5. Nombre vacío o muy largo: se recorta a 40 caracteres; vacío → "Su familiar". Prueba Jest.

---

### Tarea 1: Migración 0009 y pruebas pgTAP

**Archivos:** crear `supabase/migrations/0009_avisos_push.sql`, `supabase/tests/13_avisos.test.sql`; modificar
`supabase/tests/01_estructura.test.sql` (lista de tablas) y `supabase/config.jsonc` **no** (solo se agrega la función en la
copia local; ver Tarea 3).

**Produce:**
- Tablas (RLS activo, sin privilegios para la app): `dispositivo(id, usuario_id, token, plataforma, visto_en, activo,
  desactivado_en, motivo_baja, creado_en, actualizado_en, eliminado_en)`, único `(usuario_id, token)` e índice único de
  `token` donde `activo`; `envio_aviso(aviso_id pk, llego_en, estado, intentos, tomado_en, resultado_en, detalle, …)`;
  `ticket_push(id pk, aviso_id, dispositivo_id, creado_en, revisado_en, resultado)`.
- Estados de `envio_aviso`: `pendiente, tomado, enviado, fallido, deshecho, visto, sin_vinculo, sin_dispositivo, limitado, vencido`.
- Para `authenticated`: `registrar_dispositivo(token text, plataforma text) returns void`,
  `soltar_dispositivo(token text) returns void`, `telefono_de_paciente(paciente_id uuid) returns text`.
- Solo `service_role`: `tomar_avisos(gracia_segundos int default 60, limite int default 50)` →
  `(aviso_id uuid, usuario_id uuid, paciente_id uuid, nombre text, dispositivos jsonb)`;
  `anotar_envio(aviso_id uuid, estado text, detalle text, tickets jsonb, invalidos uuid[])`;
  `tickets_por_revisar(limite int default 300)` → `(id text, dispositivo_id uuid)`;
  `anotar_recibos(recibos jsonb, invalidos uuid[])`.
- `interno.despachar_avisos()` (lee `avisos_url` y `avisos_secreto` de Vault; sin ellos no hace nada) y el trabajo de
  `pg_cron` `tulipan-avisos` cada `15 seconds`, más `tulipan-limpiar-cron` diario.

- [ ] Escribir `13_avisos.test.sql`: Beto (activo, `avisar_off`) recibe; Carla (apagado), Dora (retirada), Beto bloqueado y
      Ana bloqueada no; deshecho antes de la espera → `deshecho`; antes de 60 s no se toma; dos avisos en 10 min → uno
      `limitado`; sin celular → `sin_dispositivo`; creado hace 13 h → `vencido`; `tomado` viejo se reintenta; el token pasa a
      la cuenta nueva; `soltar_dispositivo` solo suelta lo propio; `telefono_de_paciente` da el teléfono a Beto y null a Fabio;
      la app no puede leer `dispositivo` ni llamar `tomar_avisos`; un token con formato raro se rechaza.
- [ ] Correr en la instancia local aparte: falla (no existen las funciones).
- [ ] Escribir la migración.
- [ ] `test db` pasa completo (incluye 01_estructura con las 3 tablas nuevas).
- [ ] Commit.

### Tarea 2: Lógica de envío (módulo compartido) y Edge Function

**Archivos:** crear `supabase/functions/_compartido/avisos.ts` (sin imports, TypeScript puro),
`supabase/functions/enviar-avisos/index.ts` (Deno), `tests/avisosPush.test.ts`; modificar `tsconfig.json` (excluir
`supabase/functions/*/index.ts`) y `supabase/README.md`.

**Produce (en `_compartido/avisos.ts`):**
- `CANAL_APOYO = 'avisos-apoyo'`, `TIPO_APOYO = 'aviso_apoyo'`.
- `textoAviso(nombre: string): { title: string; body: string }`.
- `interface BaseAvisos { tomar(): Promise<AvisoPorEnviar[]>; anotarEnvio(a: AnotarEnvio): Promise<void>; ticketsPorRevisar(): Promise<{ id: string; dispositivo_id: string }[]>; anotarRecibos(r: { id: string; resultado: string }[], invalidos: string[]): Promise<void> }`.
- `interface ServicioExpo { enviar(m: MensajeExpo[]): Promise<TicketExpo[]>; recibos(ids: string[]): Promise<Record<string, ReciboExpo>> }`.
- `procesar({ base, expo }): Promise<{ enviados: number; fallidos: number; revisados: number }>`.
- `expoHttp(fetch, token?, url?)`, `mismoSecreto(a, b)` (comparación de tiempo constante).
- Mensaje: `{ to, title, body, data: { tipo, avisoId, pacienteId, destino }, channelId: 'avisos-apoyo', priority: 'high', sound: 'default', ttl: 7200 }`; lotes de 100.

- [ ] Pruebas Jest: manda a cada celular activo devuelto y a nadie más; el texto no contiene `parkinson`, `off` ni nombres
      del catálogo de `src/data/semilla` (sin importar mayúsculas); `DeviceNotRegistered` en ticket o recibo desactiva ese
      celular; error de red de Expo → `pendiente` (reintento); 150 celulares → 2 lotes; nombre vacío o largo.
- [ ] Implementar; pasan. `index.ts`: revisa `x-tulipan-secreto` contra `AVISOS_SECRETO`, usa `SUPABASE_SECRET_KEYS.default`
      (o `SUPABASE_SERVICE_ROLE_KEY`) y `EXPO_PUSH_URL` opcional (para pruebas locales).
- [ ] Commit.

### Tarea 3: Prueba de punta a punta en local (sin Expo real)

- [ ] Instancia aparte: copia de `supabase/` en el scratchpad con `project_id` `tulipan015` y puertos +100; `start`,
      secretos locales, `functions serve`, un servidor falso de Expo en Node; registrar un aviso como Ana → a los ~60-75 s el
      servidor falso recibe un mensaje para el token de Beto. Apagar al terminar. (Evidencia para el PR; no se sube.)

### Tarea 4: La app registra y suelta su celular

**Archivos:** crear `src/notifications/dispositivo.ts`, `tests/dispositivo.test.ts`; modificar `src/notifications/permisos.ts`
(`pedirAvisosApoyo(nombre)`), `src/notifications/recordatorios.ts` (canal `avisos-apoyo` con `sound: 'apoyo.wav'`; el
manejador no muestra avisos de apoyo de otra cuenta), `src/session/Sesion.tsx`, `app.json` (plugin `sounds`),
`app.config.js` (nuevo: `googleServicesFile` desde `GOOGLE_SERVICES_JSON` o `./google-services.json`), `.gitignore`,
`assets/sonidos/apoyo.wav` (generado por `scripts/generar-sonido-apoyo.mjs`).

**Produce:** `registrarDispositivo(rpc: LlamarRpc, opciones?: { forzar?: boolean }): Promise<'registrado' | 'sin_permiso' | 'igual' | 'fallo'>`,
`soltarDispositivo(rpc: LlamarRpc): Promise<void>`, `fijarDestinatario(usuarioId: string | null)`, `esDeOtraCuenta(data)`.
`LlamarRpc = (fn: string, args: Record<string, unknown>) => Promise<{ error: unknown }>`.

- [ ] Pruebas: sin permiso no pide token; con permiso registra con `plataforma`; mismo token en menos de 24 h no vuelve a
      llamar; soltar llama `soltar_dispositivo` y `unregisterForNotificationsAsync` y borra lo guardado aunque falle la red.
- [ ] Implementar; conectar en `Sesion`: tras cada vuelta `ok`, registrar; si la cuenta acompaña a alguien con `avisar_off`
      y no hay permiso, ofrecer una vez por sesión; `addPushTokenListener` → registrar con `forzar`; en `salir`, soltar
      (con tiempo máximo de 4 s) antes de cerrar la sesión de la nube.
- [ ] Commit.

### Tarea 5: Teléfono del paciente

**Archivos:** crear `src/app/telefono.tsx`, `src/features/off/telefono.ts` (`limpiarTelefono(texto): string | null`, acepta
10 dígitos o `+` y 10-15 dígitos); modificar `src/data/repositorio/cuenta.ts` (`guardarTelefono(db, usuarioId, telefono)` vía
`cambiarFila('usuario')`, `telefonoDePaciente(db, usuarioId, pacienteId)` con `exigir('ver')`), `src/data/nube/cuenta.ts` y
`guardarCuentaLocal` (bajar el teléfono propio), `src/data/nube/datos.ts` + `bajar.ts` (`telefono(pacienteId)`, se guarda en
el `usuario` del paciente; un rechazo se ignora), `tests/nubeSimulada.ts`, `src/app/(tabs)/perfil.tsx` (fila "Su teléfono").

- [ ] Pruebas: `limpiarTelefono`; guardar encola un `actualizar` de `usuario` solo con `telefono`; la bajada guarda el teléfono
      del paciente en el celular del acompañante; `telefonoDePaciente` exige vínculo.
- [ ] Implementar; pasan. Commit.

### Tarea 6: Pantallas del aviso

**Archivos:** crear `src/app/aviso/[id].tsx`; modificar `src/components/off.tsx` (`TarjetaAvisoRecibido`: texto "{nombre}
avisó que necesita apoyo", botones "Llamar a {nombre}" y "Ya lo vi"), `src/app/_layout.tsx` (tocar un aviso de apoyo →
elegir paciente, sincronizar, abrir `/aviso/{id}`; recibirlo en primer plano → sincronizar), `src/app/off.tsx` (vista previa
con el texto real y el aviso sin internet), `src/data/repositorio/off.ts` (`avisoRecibido(db, usuarioId, avisoId)`,
`avisosSinSubir(db, registroId): Promise<number>`).

- [ ] Pruebas de repositorio: `avisoRecibido` solo del destinatario; `avisosSinSubir` cuenta los de la cola sin enviar.
- [ ] Implementar; revisar en el navegador con `browser-automation` (pantalla de off y tarjeta); capturas para el PR.
- [ ] Commit.

### Tarea 7: Cierre

- [ ] `npm run typecheck`, `npm run lint`, `npm test`, `supabase test db` (instancia aparte).
- [ ] `superpowers:requesting-code-review`; corregir.
- [ ] Tablero `specs/README.md` y casillas del spec; pasos para la coordinadora en el PR (Firebase, EAS, secretos, Vault,
      despliegue, APK); nota de privacidad para 013 fase B (Expo y Google como encargados; el teléfono del paciente).
- [ ] Integrar `main`, renumerar si hace falta, PR.
