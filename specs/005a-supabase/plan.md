# Plan 005a — Supabase: esquema y seguridad

**Meta:** el servidor de Tulipán: esquema PostgreSQL, reglas de acceso, invitaciones, pruebas, latido y respaldo cifrado.

**Spec:** `specs/005a-supabase/spec.md`. **Ejecución:** en la misma sesión, tarea por tarea.

**Arquitectura:** migraciones SQL numeradas en `supabase/migrations`. El acceso se decide con RLS y tres funciones
(`puede_ver`, `puede_registrar`, `puede_administrar`). Lo que la app no debe poder falsificar (autoría, marcas de
tiempo, columnas editables, bitácora) lo ponen disparadores del esquema `interno`, que la API no expone.

**Herramientas:** Supabase CLI 3.8.0 (`npx supabase@3.8.0`), PostgreSQL 17, pgTAP, `age`, `rclone`.

## Restricciones

- Solo se toca `supabase/`, `.github/workflows/`, `.env.example` y los documentos de este spec.
- Nada se aplica al proyecto real "tulipan". Todo se prueba en Supabase local.
- Sin `delete`, sin personas ficticias, sin secretos. SQL estándar salvo `auth.uid()` y `auth.users`.

## Decisiones

| Tema | Decisión | Motivo |
| --- | --- | --- |
| `fuente` | `paciente` / `observado` (el spec dice `propio`) | Es el valor del esquema actual y de `tests/permisos.test.ts` |
| Ids de lo que publica el servidor (cuestionarios, medicamentos, contenido, directorio, documentos) | `text`, iguales a los del celular (`animo-diario-v1`) | No se generan en el celular; 005c no tiene que traducirlos. Lo que crea la persona sí es `uuid` |
| `auth_id` | No existe | `usuario.id` ya es `auth.users.id` |
| Fila hija y `paciente_id` | Llave foránea compuesta `(padre_id, paciente_id)` | La base lo garantiza sin disparador |
| Cancelación en bloqueo | `usuario.bloqueado_en` y `paciente.bloqueado_en`; las pone `bloquear_cuenta`, solo con la llave del servidor | Punto 12 del spec. La de `paciente` cubre a quien no tiene cuenta. `solicitud_arco` es del 013 |
| Alcance del bloqueo | Nadie ve los datos: ni el paciente ni sus acompañantes. Una cuenta de acompañante bloqueada tampoco aparece, pero lo que registró se conserva | `docs/legal/investigacion.md` §9.3 y §9.6 |
| Cómo se entera la app | `cuenta_bloqueada()` para la propia; el vínculo desaparece para el acompañante | 005c, punto 7: sin una señal, solo vería listas vacías |
| Id de la dosis | La llave de `registro_toma` usa `on update cascade` | El id deriva de la fecha y el 021 lo reemplazará |
| `creado_en` | Se respeta la hora del celular si no es futura; `actualizado_en` siempre es de la base | Una dosis registrada sin internet conserva su momento |
| Correo y teléfono | Cada quien ve solo su fila de `usuario`; los nombres salen de `personas_de_paciente` | Un acompañante no necesita el correo de otro |
| Código fallido | `canjear_invitacion` **devuelve** el motivo en vez de lanzar error | Un error desharía el conteo de intentos |
| Límite de intentos | 5 fallidos por hora y usuario (provisional) | El spec no fija el número |
| Lecturas en la bitácora | Solo se anotan escrituras | Ninguna función `rpc` de este spec lee datos de salud; `personas_de_paciente` solo da nombres y se llamaría en cada sincronización |
| Respuestas de cuestionario | Solo las agrega quien contestó; se deshace la `aplicacion` completa | Si no, un acompañante cambiaría respuestas que figuran como del paciente |

## Casos que hay que cuidar

1. `insert ... returning` del propio paciente: `puede_ver` no ve la fila recién insertada → la política compara `usuario_id`.
2. Reenviar "deshacer" dos veces no falla; quitar `eliminado_en` sí.
3. Dos canjes simultáneos del mismo código: solo uno gana.
4. Una persona que ya acompaña canjea otro código: se actualiza su permiso, no se duplica el vínculo.
5. Una persona sin sesión (`anon`) solo puede llamar `latido`.

## Tareas

### 1. Proyecto y esquema
Archivos: `supabase/config.toml`, `migrations/0001_esquema.sql`, `tests/01_estructura.test.sql`
- [x] Prueba: existen las 24 tablas, los 13 catálogos y la restricción única de `dosis_programada`; una fila hija con
      otro `paciente_id` falla con `23503`.
- [x] Esquema con dominio `momento_local` (texto ISO sin zona) y disparador de marcas de tiempo.

### 2. Acceso, autoría y bitácora
Archivos: `migrations/0002_seguridad.sql`, `tests/01_estructura`, `02_permisos`, `03_autoria`, `04_bitacora`
- [x] Pruebas: RLS en todas las tablas; ninguna política ni privilegio de `delete`; las situaciones de
      `tests/permisos.test.ts`; autoría falsificada se corrige; columnas no editables se rechazan; bloqueo.
- [x] `puede_ver(uuid)`, `puede_registrar(uuid)`, `puede_administrar(uuid) → boolean`;
      `personas_de_paciente(uuid) → (id uuid, nombre text)`; `latido() → timestamptz`.
- [x] Disparadores `interno.autoria`, `interno.solo_columnas(col, ...)`, `interno.anotar_bitacora`.

### 3. Invitaciones
Archivos: `migrations/0003_invitaciones.sql`, `tests/05_invitaciones.test.sql`
- [x] Pruebas: código válido, vencido, usado, inventado, propio; límite de intentos; solo se guarda la huella.
- [x] `crear_invitacion(uuid, text) → (codigo text, expira_en timestamptz)`;
      `canjear_invitacion(text) → (resultado text, paciente_id uuid, vinculo_id uuid)`.

### 4. Datos iniciales
Archivos: `migrations/0004_datos_iniciales.sql`, `tests/06_datos_iniciales.test.sql`
- [x] Generar el SQL desde la semilla de la app para que coincida; sin personas, sin directorio ficticio.

### 5. Automatización
Archivos: `.github/workflows/{base-de-datos,latido,respaldo}.yml`, `supabase/scripts/{respaldar,restaurar}.sh`
- [x] Pruebas de la base en cada PR; latido cada 3 días; respaldo semanal cifrado.
- [x] Probar en local: latido por HTTP, respaldo, descifrado y restauración con conteos iguales.

### 6. Preparar la cancelación (punto 12, agregado después de la primera revisión)
Archivos: `migrations/0001`, `0002`, `0003` (aún no están en `main`), `tests/08_bloqueo.test.sql`
- [x] Pruebas: con la paciente bloqueada, ni ella ni sus acompañantes ven, registran o deshacen nada; con un acompañante
      bloqueado, la paciente conserva sus datos y él no aparece; la app no puede bloquear ni desbloquear; bloquear
      dos veces conserva la primera fecha; los códigos sin usar vencen; cambiar el id de una dosis arrastra sus registros.
- [x] `bloquear_cuenta(usuario_id uuid) → void` (solo `service_role`), `cuenta_bloqueada() → boolean`.
- [x] No se construye la anonimización ni la reactivación (021 y 013).

### 7. Documentos y cierre
Archivos: `supabase/README.md`, `.env.example`, `spec.md`, `specs/README.md`
- [x] Verificar, revisar el código, marcar criterios, commit, push y PR.
