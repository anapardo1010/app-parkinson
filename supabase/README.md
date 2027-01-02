# Supabase: el servidor de Tulipán

Aquí vive la base en la nube: esquema, reglas de acceso, invitaciones y sus pruebas (spec 005a).
La app entra con correo y código (spec 005b) y sube y baja los registros sola (spec 005c, `src/data/nube/`).

| Carpeta | Qué tiene |
| --- | --- |
| `migrations/` | Cambios de la base, numerados. **Uno que ya está en `main` no se edita: se agrega otro** |
| `tests/` | Pruebas pgTAP con personas ficticias que se deshacen al terminar |
| `scripts/` | Respaldar y restaurar |
| `config.jsonc` | Configuración de Supabase **local** |
| `plantillas/` | Correo con el código para entrar (spec 005b) |

## Trabajar en local

Necesita Docker abierto. La CLI se usa con versión fija:

```bash
npx supabase@3.8.0 db start     # levanta solo la base y aplica las migraciones
npx supabase@3.8.0 test db      # corre las pruebas
npx supabase@3.8.0 db reset     # la crea de nuevo desde cero
npx supabase@3.8.0 stop         # apaga
```

GitHub corre las mismas pruebas en cada PR (`.github/workflows/base-de-datos.yml`).

## Aplicar migraciones al proyecto real

Solo después de un PR aprobado, desde `main`, y lo hace una persona con acceso al proyecto:

```bash
npx supabase@3.8.0 login
npx supabase@3.8.0 link --project-ref vgtlwkhmuqfvkekoilfk
npx supabase@3.8.0 db push --remote --dry-run   # muestra qué se aplicaría
npx supabase@3.8.0 db push --remote             # pide confirmación
```

**Primero la migración, después la app.** Aplique las migraciones antes de repartir un APK que las necesite. Si la app
llega antes, no baja datos ni sube registros hasta que se apliquen (los guarda y reintenta; no se pierden).

Antes de la 0005, esta consulta debe dar 0; si no, la migración se detiene sin cambiar nada:
`select count(*) from cita where especialidad_codigo is null;`

Sin `--remote`, la CLI 3 trabaja sobre la base **local**.

## Cómo se protege la información

- **Quién ve qué:** `puede_ver`, `puede_registrar` y `puede_administrar` aplican las reglas de
  `src/features/permisos/permisos.ts`. Todas las tablas tienen Row Level Security.
- **Autoría:** `registrado_por` y `fuente` los calcula la base, aunque la app mande otra cosa.
- **Cambios:** `interno.solo_columnas` limita qué se puede editar. En los registros clínicos, solo `eliminado_en`.
- **Borrar:** nadie tiene permiso de `delete`, ni la llave `service_role`.
- **Bitácora:** cada escritura de alguien que no es el paciente queda en `bitacora_acceso`.
- **Bloqueo por cancelación:** con `bloqueado_en` en la cuenta, nadie ve sus datos, tampoco la propia persona.
  Lo hace `bloquear_cuenta(usuario_id)`, que solo acepta la llave del servidor. Pedirlo desde la app es del spec 013.

Al agregar una tabla: activar RLS, escribir sus políticas y dar los privilegios (`grant`) a mano. Las pruebas de
`01_estructura.test.sql` fallan si falta algo.

### Funciones que usa la app

| Función | Qué hace |
| --- | --- |
| `crear_invitacion(paciente_id, permiso)` | Devuelve `codigo` y `expira_en` (48 horas). Solo el paciente |
| `canjear_invitacion(codigo)` | Devuelve `resultado`, `paciente_id` y `vinculo_id` |
| `personas_de_paciente(paciente_id)` | Nombres de quienes acompañan o acompañaron, sin correo ni teléfono |
| `cuenta_bloqueada()` | Dice si la cuenta de quien pregunta está en bloqueo |
| `latido()` | Mantiene activo el proyecto |
| `registrar_dispositivo(token, plataforma)` / `soltar_dispositivo(token)` | El celular recibe (o deja de recibir) los avisos de apoyo (015) |
| `soltar_token(token)` | Sin sesión: suelta el celular de una sesión que se cerró sin internet (015). La única, con `latido`, que no pide sesión |
| `telefono_de_paciente(paciente_id)` | Teléfono de la persona para "Llamar" desde un aviso; null si no lo escribió (015) |

`resultado` puede ser `ok`, `codigo_invalido`, `codigo_vencido`, `codigo_usado`, `es_su_paciente` o
`demasiados_intentos` (5 fallos en una hora; límite provisional).

### Para quien conecte la app (005b, 005c)

- **Un cambio sin permiso no da error:** responde bien, con 0 filas. La cola debe revisar cuántas filas cambiaron.
- **Un acompañante de solo lectura no puede subir `dosis_programada`:** su celular no debe encolar las que genera.
- **`creado_en` se manda con zona** (`...Z` o `-06:00`). SQLite lo guarda sin zona y la base lo leería como UTC.
- **SQLite guarda 0/1** donde la base usa `true`/`false`.
- **Avisos reenviados:** si el paciente apagó `avisar_off` entre un envío y otro, el reenvío da `42501` aunque el
  aviso ya esté guardado. Antes de marcarlo como fallido, revise si existe.
- **Retirar a un acompañante vence los códigos sin usar** de ese paciente; los demás invitados necesitan uno nuevo.
- **Una respuesta suelta no se deshace:** se deshace su `aplicacion`.
- **Cuenta bloqueada:** todo responde vacío, sin error. Llame a `cuenta_bloqueada()` antes de sincronizar.
- **Paciente bloqueado:** el vínculo desaparece de la lista del acompañante. Si un vínculo que estaba en el celular ya
  no llega, hay que vaciar los datos de ese paciente.
- **Autor sin nombre:** `personas_de_paciente` omite cuentas bloqueadas; la app debe mostrar algo como "Acompañante".

### Para la cancelación (013, 021, 007)

- El bloqueo se puede repetir y conserva la primera fecha. **No existe todavía una función para reactivar.**
- La exportación (007) debe excluir expedientes con `bloqueado_en`, en `paciente` o en su `usuario`.
- El id de una dosis se puede reemplazar: sus registros lo siguen (`on update cascade`).
- `interno.marcas_de_tiempo` no deja cambiar `creado_en` y pone `actualizado_en`. El 021 tendrá que desactivar ese
  disparador durante su operación. No use `session_replication_role = replica`: también apaga la cascada.

## Directorio de apoyo (014)

Los contactos viven en `contacto_directorio`. La app recibe solo los `publicado` y guarda una copia en el celular.
De dónde salió cada dato: `specs/014-directorio/fuentes.md`. Qué falta confirmar: `specs/014-directorio/verificar.md`.

**Orden al publicar la app:** primero se aplica `0006_directorio.sql` al proyecto real y después se reparte la app que la usa. Sin
ella, el directorio no se actualiza y los lugares sugeridos se rechazan.

**Publicar, corregir o retirar un contacto** es una migración nueva, más el mismo cambio en `src/data/semilla/directorio.ts`
(`tests/directorio.test.ts` falla si no coinciden). Llega sola a los celulares en la siguiente sincronización. Cambiar solo la semilla
no corrige un celular ya instalado: sirve para las instalaciones nuevas.

```sql
update public.contacto_directorio set estado_publicacion = 'publicado', verificado_en = '2027-01-12' where id = 'dir-pue-cree';
```

- Escriba cada `update` empezando en la primera columna, sin punto y coma dentro de los textos: la prueba los lee así.
- Para **retirar** uno ya publicado, ponga `eliminado_en` (en la migración, `'2027-01-12T00:00:00Z'`) y déjelo `publicado`. Si solo lo regresa a `revisado`, la nube
  deja de mandarlo y los celulares que ya lo tienen lo siguen mostrando. En la semilla, quítelo de la lista y agregue su id a
  los que `sembrarDirectorio` retira.

**Leer los reportes** ("Este dato está mal" y lugares sugeridos), en el panel → SQL Editor:

```sql
select r.creado_en, coalesce(c.nombre, 'Sugerencia en ' || e.etiqueta) as sobre, c.telefono, r.comentario
  from public.reporte_contacto r
  left join public.contacto_directorio c on c.id = r.contacto_id
  left join public.estado e on e.codigo = r.estado_codigo
 where r.eliminado_en is null order by r.creado_en desc;
```

La consulta no muestra quién reportó: no hace falta para corregir el dato. El comentario es texto libre y podría traer datos
personales; no lo copie fuera del panel.

## Registro con correo (005b)

La persona escribe su correo, recibe un código de 6 números y lo escribe en la app. No hay contraseña.
La app usa `signInWithOtp` y `verifyOtp` (`src/data/nube/acceso.ts`).

### Configuración del proyecto real

`config.jsonc` solo aplica a la base local; en el proyecto "tulipan" se configura en el panel. Los valores deben
coincidir con `config.jsonc`:

| Dónde (panel de Supabase) | Qué dejar |
| --- | --- |
| Authentication → Sign In / Providers → Email | Activado. "Confirm email" puede quedar como esté: el código ya confirma el correo |
| Authentication → Sign In / Providers → Email OTP Length | 6 |
| Authentication → Sign In / Providers → Email OTP Expiration | 600 segundos (10 minutos) |
| Authentication → Sign In / Providers | "Allow new users to sign up" activado; "Allow anonymous sign-ins" desactivado |
| Authentication → Rate Limits | Reenvío como mínimo cada 60 s |
| Authentication → Emails → Templates → **Magic Link** y **Confirm signup** | Asunto "Su código para entrar a Tulipán"; cuerpo: el contenido de `plantillas/codigo.html` |

La plantilla muestra `{{ .Token }}` (el código), no un enlace. Supabase manda "Confirm signup" a un correo nuevo y
"Magic Link" a uno que ya tiene cuenta: por eso las dos llevan el mismo texto.

**Estado del proyecto real (31 de diciembre de 2026):** configurado y probado con un registro completo.
SMTP de Gmail (etapa piloto) activo, plantillas en español, código de 6 números que vence en 10 minutos y 30
correos por hora.

Detalles que costaron una prueba:
- Los proyectos nuevos traen **códigos de 8 números**: hay que cambiar Email OTP Length a 6 y guardar.
- Sin SMTP propio, Supabase **no deja editar las plantillas**, y la de por omisión manda un enlace en lugar del
  código: el SMTP propio es obligatorio para este registro.
- Con Gmail, Supabase avisa que es un proveedor "personal": es esperado en el piloto; algún correo puede caer en
  spam.

### Envío de correos por etapas

Cambiar de etapa es **solo configuración del panel** (Authentication → Emails → SMTP Settings); la app no cambia.

| Etapa | Remitente | Pasos |
| --- | --- | --- |
| Desarrollo (ahora) | Correo integrado de Supabase | Nada que configurar. Manda pocos correos por hora: alcanza para probar |
| Piloto (3 personas) | Gmail personal de la coordinadora | 1. En esa cuenta de Google, activar la verificación en dos pasos. 2. Crear una **contraseña de aplicación** (Cuenta de Google → Seguridad → Contraseñas de aplicaciones). 3. En SMTP Settings: host `smtp.gmail.com`, puerto `587`, usuario = el correo, contraseña = la de aplicación, nombre del remitente "Tulipán". 4. Subir el límite de correos por hora en Rate Limits |
| Antes de ampliar el piloto | Gmail propio de la app (p. ej. `tulipan.app@gmail.com`) | Los mismos pasos con la cuenta nueva. Así la carpeta de Enviados de la coordinadora deja de guardar correos y códigos de participantes |
| Tiendas | Dominio propio con Resend | Verificar el dominio en Resend, crear una llave SMTP y ponerla en SMTP Settings (host `smtp.resend.com`, puerto `465`, usuario `resend`) |

La contraseña de aplicación y la llave de Resend **nunca** van en el repositorio ni en la app: solo en el panel.

### Probar en local

`npx supabase@3.8.0 start` levanta también Auth y Mailpit. Los correos no salen: se leen en
`http://127.0.0.1:54324`. Para abrir la app contra la base local sin tocar `.env.local`:

```bash
EXPO_PUBLIC_SUPABASE_URL=http://127.0.0.1:54321 \
EXPO_PUBLIC_SUPABASE_ANON_KEY=<la "Publishable" que muestra supabase status> \
npx expo start --web
```

### Probar la sincronización contra la base local

Dos celulares simulados, con las reglas de verdad. `npm test` la omite; solo acepta direcciones locales. Los valores
salen de `npx supabase@3.8.0 status`. Deja personas ficticias en la base local: `test db` supone una base recién creada.

```bash
SUPABASE_LOCAL_URL=http://127.0.0.1:54321 SUPABASE_LOCAL_PUBLICA=<Publishable> SUPABASE_LOCAL_SECRETA=<Secret> \
npx jest tests/integracion
```

## Avisos al acompañante (015)

Cuando la persona registra un *off*, el celular de quien eligió suena aunque esté bloqueado. El aviso dice solo
"Tulipán · María le mandó un aviso. Esté al pendiente." (nunca "Parkinson", "off", "ayuda" ni medicamentos: se ve
con el celular bloqueado). Dentro de la app, ya desbloqueado, dice "María registró que está en off".

| Pieza | Qué hace |
| --- | --- |
| `dispositivo` | Celulares que reciben avisos (token de Expo). La app lo llena con `registrar_dispositivo` y lo suelta con `soltar_dispositivo` al cerrar sesión |
| `envio_aviso` | Bandeja: cada `aviso_acompanante` nuevo entra como `pendiente` y termina en `enviado`, `deshecho`, `visto`, `limitado`, `sin_vinculo`, `sin_dispositivo`, `vencido` o `fallido`. Sin datos de salud |
| `ticket_push` | Respuestas de Expo por revisar: si un celular ya no existe, se desactiva |
| `pg_cron` `tulipan-avisos` | Cada 15 s revisa si hay algo listo y solo entonces llama a la función |
| `functions/enviar-avisos` | Pide a la base qué mandar (`tomar_avisos`), lo manda por Expo Push y anota el resultado |
| `telefono_de_paciente` | El teléfono que la persona escribió en Perfil, para el botón "Llamar". Solo para quien la acompaña |

Reglas (en `tomar_avisos`): espera **1 minuto** desde que el aviso llega, por si la persona lo deshace; como mucho uno por
persona cada 10 minutos; no se manda si se deshizo, ya se vio, el vínculo ya no avisa, alguna cuenta está bloqueada o
llegó con más de 12 horas de atraso. Los valores de tiempo son provisionales.

### Poner en marcha (una sola vez, después del PR)

Lo hace una persona con acceso al proyecto, desde `main`. Primero la base, después la función, después el APK.

1. Aplicar la migración: `npx supabase@3.8.0 db push --remote` (como en "Aplicar migraciones al proyecto real").
2. Inventar un secreto largo para que solo la base pueda llamar a la función, y guardarlo **solo** en la terminal:
   `SECRETO=$(openssl rand -hex 32)`
3. Darlo a la función: `npx supabase@3.8.0 secrets set AVISOS_SECRETO="$SECRETO"`
4. Desplegar la función **sin verificar JWT** (la protege ese secreto):
   `npx supabase@3.8.0 functions deploy enviar-avisos --no-verify-jwt`
5. En el panel → SQL Editor, guardar la dirección y el mismo secreto en Vault (cambie `PEGUE_AQUI` por el valor de
   `echo $SECRETO`):

   ```sql
   select vault.create_secret('https://vgtlwkhmuqfvkekoilfk.supabase.co/functions/v1/enviar-avisos', 'avisos_url');
   select vault.create_secret('PEGUE_AQUI', 'avisos_secreto');
   ```

6. Cierre la terminal (el secreto solo queda en Supabase). No es la llave del servidor: solo sirve para pedir una vuelta.

Si se activa la "seguridad reforzada" de Expo (expo.dev → Access tokens), agregue `EXPO_ACCESS_TOKEN` con
`secrets set`. No hace falta para el piloto.

### Revisar que funciona

```sql
-- Qué pasó con los últimos avisos (sin datos de salud).
select estado, count(*), max(llego_en) from public.envio_aviso group by estado order by 3 desc;
-- ¿La base está llamando a la función? (cada 15 s solo si hay algo listo)
select status_code, left(content::text, 80), created from net._http_response order by created desc limit 5;
```

`status_code` 401 = el secreto de Vault y el de la función no coinciden. 404 = falta desplegar la función. Los registros
de la función están en el panel → Edge Functions → enviar-avisos → Logs.

### Probar en local

Con una instancia local completa (`npx supabase@3.8.0 start`): guarde los dos secretos de Vault con
`http://host.docker.internal:54321/functions/v1/enviar-avisos`, y sirva la función con un archivo de secretos que tenga
`AVISOS_SECRETO` y, si no quiere mandar a Expo, `EXPO_PUSH_URL` apuntando a un servidor falso:

```bash
npx supabase@3.8.0 functions serve --no-verify-jwt --env-file /ruta/fuera/del/repositorio/funciones.env
```

La lógica de envío (`functions/_compartido/avisos.ts`) se prueba con Jest (`tests/avisosPush.test.ts`); la selección de
destinatarios, con pgTAP (`tests/14_avisos.test.sql`).

## Llaves

Copie `.env.example` como `.env.local` y llene la URL y la llave **publicable** (`sb_publishable_…`, Project
Settings → API Keys). Va en `EXPO_PUBLIC_SUPABASE_ANON_KEY`. Las llaves "legacy" (anon) se retiran a inicios de
2027. La llave `service_role` (o `sb_secret_…`) nunca va en la app ni en el repositorio.

Secretos en GitHub (Settings → Secrets and variables → Actions):

| Secreto | Para qué | De dónde sale |
| --- | --- | --- |
| `SUPABASE_URL` | Latido | `https://vgtlwkhmuqfvkekoilfk.supabase.co` |
| `SUPABASE_ANON_KEY` | Latido | Panel → Project Settings → API Keys (la pública) |
| `SUPABASE_DB_URL` | Respaldo | Panel → Connect → **Session pooler**, con la contraseña de la base. GitHub no puede usar la conexión directa (es solo IPv6) |
| `AGE_LLAVE_PUBLICA` | Respaldo | La que empieza con `age1...` (ver abajo) |
| `RCLONE_CONF` | Respaldo | Configuración de `rclone` del destino |
| `RESPALDO_DESTINO` | Respaldo | Por ejemplo `drive:tulipan-respaldos` |

## Latido

`.github/workflows/latido.yml` llama a `latido()` cada 3 días para que el plan gratuito no pause el proyecto.
Mientras falten los secretos o la migración en el proyecto real, falla y GitHub avisa por correo.

GitHub apaga las tareas programadas de un repositorio público tras 60 días sin actividad. Si llega ese aviso,
hay que volver a activarlas en la pestaña Actions.

## Respaldo semanal

`.github/workflows/respaldo.yml` respalda los datos cada domingo, los cifra y los sube fuera de GitHub.
**Destino decidido (31 de diciembre de 2026): Backblaze B2**, bucket privado con cifrado del lado del servidor, en
US East. Remoto de rclone `b2`, con una llave de aplicación limitada a ese bucket (lectura y escritura).
Google Drive se descartó: con un cliente propio, Google exige página y aviso de privacidad públicos para publicar la
app, y en modo de prueba el acceso vence cada 7 días.

La llave de age es **clásica** (`age-keygen -pq=false`): la versión de age que instala Ubuntu en GitHub no acepta
llaves post-cuánticas. Al abrir un respaldo, age avisa que una computadora cuántica futura podría descifrarlo; es
esperado. Cambiar a llave post-cuántica requiere instalar age 1.3 o más nuevo en `respaldo.yml`.

Secretos de GitHub: `SUPABASE_DB_URL` (Session pooler, con la contraseña de la base; si la contraseña tiene
símbolos, escribirlos en clave: `/` = `%2F`), `AGE_LLAVE_PUBLICA`, `RCLONE_CONF` y `RESPALDO_DESTINO`.

Preparación, una sola vez:

1. En una computadora de confianza: `brew install age rclone`.
2. `age-keygen -o tulipan-respaldo.txt`. Muestra la llave pública; esa va en `AGE_LLAVE_PUBLICA`.
3. Guarde `tulipan-respaldo.txt` **fuera de línea** (por ejemplo, en dos memorias USB) y bórrelo de la computadora.
   Sin esa llave los respaldos no se pueden abrir. Nunca va en GitHub ni junto a los respaldos.
4. `rclone config` para conectar el destino. El contenido del archivo que indica `rclone config file` va en `RCLONE_CONF`.
5. En Actions → Respaldo → **Run workflow**, y confirme que el archivo llegó.

### Restaurar

Se restaura en un proyecto **nuevo**, con las mismas migraciones. El respaldo trae los datos y las cuentas
(`auth.users`), no el esquema.

1. Cree el proyecto y aplique las migraciones con `db push --remote`.
2. Descargue el respaldo y tenga a la mano la llave privada.
3. Ejecute:

```bash
DB_URL='postgresql://...' supabase/scripts/restaurar.sh tulipan-FECHA.sql.gz.age tulipan-respaldo.txt
```

El script revisa el archivo antes de empezar, se niega si la base ya tiene cuentas o si la migración no coincide,
y trabaja en una sola transacción: entra todo o nada. Las personas vuelven a entrar con su correo.
