# Spec 005a — Supabase: esquema y seguridad

Estado: **implementado** · migraciones aplicadas al proyecto "tulipan" el 31 de diciembre de 2026 · latido activo en GitHub desde el 31 de diciembre de 2026 (falta el respaldo: elegir destino) · Ola 1 · Depende de: 011 (puede ir en paralelo con 012: solo toca `supabase/`, `.github/workflows/` y `.env.example`) · Bloquea: 005b, 005c y todo lo que guarda en la nube

Parte de `docs/mvp-1.0.md`. Este spec solo construye **el servidor**: la app todavía no se conecta (eso es 005b y 005c).

## Contexto

- Proyecto Supabase **gratuito** "tulipan", región **us-east-1 (North Virginia)**, project ref
  `vgtlwkhmuqfvkekoilfk` (no es secreto). Creado y vacío al 30 de diciembre de 2026.
- El modelo de datos ya existe en `src/data/esquema/` (SQLite). Las reglas de acceso ya existen en
  `src/features/permisos/permisos.ts` y se prueban en `tests/permisos.test.ts`. La nube debe aplicar **las mismas
  reglas**, pero en la base de datos, para que nadie las salte aunque modifique la app.
- El repositorio de GitHub es **público**: ninguna llave, contraseña ni respaldo de datos puede quedar en él.
- Plan gratuito: el proyecto se pausa tras 7 días sin actividad y no tiene respaldos automáticos.

## Qué debe hacer

1. **Proyecto en el repositorio:** `supabase init` dentro de `supabase/` (config de la CLI). Migraciones en
   `supabase/migrations/NNNN_nombre.sql`. Explicar en `supabase/README.md` cómo enlazar el proyecto
   (`supabase link`) y aplicar migraciones (`supabase db push`).
2. **Esquema en PostgreSQL** equivalente al de SQLite (todas las tablas, catálogos, índices, `registro_estado`,
   `aviso_acompanante`, `avisar_off`):
   - identificadores `uuid` generados **en el celular** (para poder registrar sin internet); fechas de la
     persona como `text` ISO sin zona (igual que `src/lib/fechas.ts`); marcas del sistema como `timestamptz`;
   - columnas comunes (`creado_en`, `actualizado_en`, `eliminado_en`) con disparador que actualiza `actualizado_en`;
   - `usuario.id` = `auth.users.id`.
   - `dosis_programada`: restricción única en (`horario_toma_id`, `fecha_hora_programada`). El celular genera su id
     con UUID v5 a partir de esa pareja (ver 005c), para que dos celulares no dupliquen la misma dosis.
3. **Funciones de acceso** `puede_ver(paciente_id uuid)` y `puede_registrar(paciente_id uuid)` (`security definer`,
   `stable`), con la misma lógica que `permisos.ts`: el propio paciente, o un acompañante con vínculo **activo** y
   el permiso adecuado. Una solicitud de cancelación en bloqueo (spec 013) niega el acceso a acompañantes.
4. **Row Level Security** activado en **todas** las tablas:
   - tablas de salud: `select` con `puede_ver`, `insert` con `puede_registrar`;
   - sin políticas de `delete` (nunca se borra físicamente);
   - `update` solo de `eliminado_en` (deshacer) en registros clínicos, y de los campos editables en perfil,
     prescripciones y horarios; un disparador rechaza cualquier otro cambio;
   - catálogos y contenido publicado: lectura para usuarios autenticados; escritura solo desde el servidor.
5. **Disparadores de autoría:** `registrado_por = auth.uid()` y `fuente` (`propio` si quien registra es el paciente,
   `observado` si es un acompañante) los calcula la base, ignorando lo que mande la app (CLAUDE.md, regla 3).
   Verificar que el `paciente_id` de una fila hija coincide con el de su padre (p. ej. `registro_toma` → `dosis_programada`).
6. **Bitácora:** cada lectura/escritura de datos de salud por alguien que no es el paciente se registra en
   `bitacora_acceso` (al menos escrituras; lecturas mediante las funciones `rpc` que use la app).
7. **Invitaciones:** `crear_invitacion(paciente_id, permiso)` devuelve un código de 6 caracteres y guarda solo su
   huella (hash); `canjear_invitacion(codigo)` crea el vínculo si el código está vigente (48 horas) y no se ha usado.
   Límite de intentos fallidos por usuario.
8. **Catálogos y contenido inicial:** migración de datos con catálogos, cuestionarios vigentes y contenido de calma.
   **Sin personas ficticias** (María, Juan, etc. no existen en la nube).
9. **Pruebas** con pgTAP en `supabase/tests/` (`supabase test db`), cubriendo las mismas situaciones que
   `tests/permisos.test.ts` más: acompañante de solo lectura no puede insertar; vínculo retirado pierde acceso;
   nadie puede borrar; `fuente` y `registrado_por` no se pueden falsificar; código de invitación vencido o usado
   falla. Las pruebas corren en GitHub Actions (la CLI levanta Supabase local con Docker).
10. **Mantener activo:** GitHub Action programada cada 3 días que llama una función `rpc('latido')` con la llave
    pública (secreto de GitHub `SUPABASE_ANON_KEY`, `SUPABASE_URL`).
11. **Respaldo semanal:** GitHub Action que hace `pg_dump`, **cifra** el archivo con `age` usando una llave pública
    guardada como secreto, y lo sube a un destino privado fuera de GitHub (ver Pendiente). La llave privada
    para descifrar la guarda una persona fuera de línea. Documentar cómo restaurar y **probar una restauración**.
12. **Preparar la cancelación** (spec 013, `docs/legal/investigacion.md` §9):
    - `usuario.bloqueado_en` (y lo que haga falta en `paciente`): una cuenta bloqueada no aparece para nadie en
      RLS, no puede registrar y no se exporta. Bloquear lo hace una función del servidor, nunca la app.
    - Que la futura anonimización (spec 021) sea posible sin borrar filas: las llaves foráneas hacia
      `dosis_programada.id` deben permitir reemplazar el id (`on update cascade`), porque el id deriva de la fecha.
    - **No** construir la anonimización aquí: es el spec 021.
13. **Llaves:** `.env.local` (ignorado por git) con `EXPO_PUBLIC_SUPABASE_URL` y `EXPO_PUBLIC_SUPABASE_ANON_KEY`;
    `.env.example` con los nombres vacíos. La llave `service_role` **nunca** va en la app ni en el repositorio.

## Reglas

| Regla | Valor |
| --- | --- |
| Acceso | Solo por RLS + `puede_ver` / `puede_registrar`; nunca desactivar RLS |
| Borrado | Sin `delete` en ninguna tabla |
| Autoría | Calculada por la base |
| Migraciones | Una vez en `main`, no se editan: se agrega una nueva |
| Compatibilidad | SQL estándar de PostgreSQL; nada exclusivo de Supabase fuera de `auth.uid()` y `auth.users` |
| Secretos | Solo en `.env.local` y en secretos de GitHub |

## Criterios de aceptación

- [x] `supabase db reset` en local crea todo sin errores; `supabase test db` pasa.
- [x] GitHub Actions corre las pruebas de la base en cada PR.
- [x] Ninguna tabla queda sin RLS (prueba que lo revisa en `pg_tables`).
- [x] Las situaciones de `tests/permisos.test.ts` dan el mismo resultado en la base.
- [ ] El latido y el respaldo corren manualmente (`workflow_dispatch`) con éxito; la restauración se probó en un
      proyecto local y está documentada.
      *(Restauración probada en local. Falta correr ambos en GitHub: necesitan los secretos, el destino y las migraciones.)*
- [x] Ningún secreto en el repositorio (revisar el diff).
- [x] Migraciones aplicadas al proyecto "tulipan" (lo confirma la persona que tiene acceso).

## Pendiente (decide el equipo)

- **Destino del respaldo cifrado** fuera de GitHub (p. ej. una carpeta privada de Google Drive del proyecto).
- Si el repositorio pasa a privado antes del piloto (recomendado: el código puede ser público, pero reduce riesgos).

## Fuera de alcance

Conectar la app (005b), sincronización (005c), avisos push (015), exportación (007).
