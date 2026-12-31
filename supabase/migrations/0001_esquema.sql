-- Spec 005a · Esquema de la nube, equivalente a src/data/esquema (SQLite).
--
-- Diferencias a propósito con el celular:
--  * Lo que crea una persona lleva id uuid, generado en el celular (así se puede registrar sin internet).
--    Lo que publica el servidor (cuestionarios, medicamentos, contenido...) conserva su id de texto.
--  * usuario.id es auth.users.id; por eso no existe auth_id.
--  * Las fechas de la persona son texto ISO sin zona (dominio momento_local, igual que src/lib/fechas.ts);
--    las marcas del sistema son timestamptz.
--  * La llave (padre_id, paciente_id) impide que una fila hija apunte a datos de otro paciente.
--
-- Una vez en main este archivo no se edita: los cambios van en una migración nueva.

create schema if not exists interno;
comment on schema interno is 'Funciones de apoyo. La API no lo expone.';

create domain public.momento_local as text
  check (value ~ '^\d{4}-(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])(T([01]\d|2[0-3]):[0-5]\d(:[0-5]\d)?)?$');
comment on domain public.momento_local is
  'Fecha u hora local de la persona, sin zona: YYYY-MM-DD o YYYY-MM-DDTHH:MM[:SS].';

-- ============ Catálogos ============

create table public.parentesco (
  codigo   text primary key,
  etiqueta text not null,
  orden    integer not null default 0,
  activo   boolean not null default true
);

create table public.permiso (
  codigo   text primary key,
  etiqueta text not null,
  orden    integer not null default 0,
  activo   boolean not null default true
);

create table public.estado_toma (
  codigo   text primary key,
  etiqueta text not null,
  orden    integer not null default 0,
  activo   boolean not null default true
);

create table public.motivo_omision (
  codigo   text primary key,
  etiqueta text not null,
  orden    integer not null default 0,
  activo   boolean not null default true
);

create table public.unidad_dosis (
  codigo   text primary key,
  etiqueta text not null,
  orden    integer not null default 0,
  activo   boolean not null default true
);

create table public.especialidad (
  codigo   text primary key,
  etiqueta text not null,
  orden    integer not null default 0,
  activo   boolean not null default true
);

create table public.tipo_consentimiento (
  codigo   text primary key,
  etiqueta text not null,
  orden    integer not null default 0,
  activo   boolean not null default true
);

create table public.tipo_contenido (
  codigo   text primary key,
  etiqueta text not null,
  orden    integer not null default 0,
  activo   boolean not null default true
);

create table public.categoria_directorio (
  codigo   text primary key,
  etiqueta text not null,
  orden    integer not null default 0,
  activo   boolean not null default true
);

create table public.estado (
  codigo   text primary key,
  etiqueta text not null,
  orden    integer not null default 0,
  activo   boolean not null default true
);

create table public.tipo_instrumento (
  codigo   text primary key,
  etiqueta text not null,
  orden    integer not null default 0,
  activo   boolean not null default true
);

create table public.tipo_respuesta (
  codigo   text primary key,
  etiqueta text not null,
  orden    integer not null default 0,
  activo   boolean not null default true
);

create table public.estado_motor (
  codigo   text primary key,
  etiqueta text not null,
  orden    integer not null default 0,
  activo   boolean not null default true
);

-- ============ Personas y acceso ============

create table public.usuario (
  id        uuid primary key references auth.users (id),
  nombre    text not null,
  correo    text,
  telefono  text,
  bloqueado_en timestamptz,
  creado_en      timestamptz not null default now(),
  actualizado_en timestamptz not null default now(),
  eliminado_en   timestamptz
);

create table public.paciente (
  id                uuid primary key,
  usuario_id        uuid references public.usuario (id),
  nombre_preferido  text not null,
  anio_nacimiento   integer,
  sexo              text,
  estado_codigo     text references public.estado (codigo),
  anio_diagnostico  integer,
  bloqueado_en      timestamptz,
  creado_en      timestamptz not null default now(),
  actualizado_en timestamptz not null default now(),
  eliminado_en   timestamptz
);
comment on column public.paciente.usuario_id is 'Opcional: el paciente puede no tener cuenta.';
comment on column public.paciente.nombre_preferido is 'Dato de identidad; nunca se exporta.';
comment on column public.usuario.bloqueado_en is
  'Cuenta en bloqueo por cancelación (docs/legal/investigacion.md §9). Nadie la ve, no registra y no se exporta. La pone bloquear_cuenta.';
comment on column public.paciente.bloqueado_en is
  'Expediente en bloqueo: nadie lo ve, tampoco el paciente, y no se exporta. La pone bloquear_cuenta.';

create table public.vinculo_acompanante (
  id                uuid primary key default gen_random_uuid(),
  paciente_id       uuid not null references public.paciente (id),
  usuario_id        uuid not null references public.usuario (id),
  parentesco_codigo text references public.parentesco (codigo),
  permiso_codigo    text not null references public.permiso (codigo),
  estado_vinculo    text not null check (estado_vinculo in ('pendiente', 'activo', 'retirado')),
  revocado_en       timestamptz,
  avisar_off        boolean not null default false,
  creado_en      timestamptz not null default now(),
  actualizado_en timestamptz not null default now(),
  eliminado_en   timestamptz
);

create table public.invitacion (
  id             uuid primary key default gen_random_uuid(),
  paciente_id    uuid not null references public.paciente (id),
  codigo_hash    text not null,
  permiso_codigo text not null references public.permiso (codigo),
  expira_en      timestamptz not null,
  usado_en       timestamptz,
  usado_por      uuid references public.usuario (id),
  creado_en      timestamptz not null default now(),
  actualizado_en timestamptz not null default now(),
  eliminado_en   timestamptz
);

create table public.documento_legal (
  id                         text primary key,
  tipo_consentimiento_codigo text not null references public.tipo_consentimiento (codigo),
  version                    text not null,
  vigente_desde              public.momento_local not null,
  resumen                    text,
  creado_en      timestamptz not null default now(),
  actualizado_en timestamptz not null default now(),
  eliminado_en   timestamptz,
  unique (tipo_consentimiento_codigo, version),
  unique (id, tipo_consentimiento_codigo)
);

create table public.consentimiento (
  id                         uuid primary key,
  usuario_id                 uuid not null references public.usuario (id),
  paciente_id                uuid references public.paciente (id),
  tipo_consentimiento_codigo text not null references public.tipo_consentimiento (codigo),
  documento_legal_id         text not null,
  otorgado                   boolean not null,
  registrado_en              timestamptz not null default now(),
  creado_en      timestamptz not null default now(),
  actualizado_en timestamptz not null default now(),
  eliminado_en   timestamptz,
  -- El documento aceptado tiene que ser del mismo tipo que el consentimiento.
  foreign key (documento_legal_id, tipo_consentimiento_codigo)
    references public.documento_legal (id, tipo_consentimiento_codigo)
);

-- ============ Tratamiento y adherencia ============

create table public.medicamento (
  id               text primary key,
  nombre_generico  text not null,
  nombre_comercial text,
  presentacion     text,
  creado_en      timestamptz not null default now(),
  actualizado_en timestamptz not null default now(),
  eliminado_en   timestamptz
);

create table public.prescripcion (
  id             uuid primary key,
  paciente_id    uuid not null references public.paciente (id),
  medicamento_id text not null references public.medicamento (id),
  dosis_cantidad numeric not null,
  unidad_codigo  text not null references public.unidad_dosis (codigo),
  indicaciones   text,
  fecha_inicio   public.momento_local not null,
  fecha_fin      public.momento_local,
  registrado_por uuid references public.usuario (id),
  creado_en      timestamptz not null default now(),
  actualizado_en timestamptz not null default now(),
  eliminado_en   timestamptz,
  unique (id, paciente_id)
);

create table public.horario_toma (
  id              uuid primary key,
  paciente_id     uuid not null references public.paciente (id),
  prescripcion_id uuid not null,
  hora            text not null check (hora ~ '^([01]\d|2[0-3]):[0-5]\d$'),
  dias_semana     text not null default '0123456' check (dias_semana ~ '^[0-6]+$'),
  creado_en      timestamptz not null default now(),
  actualizado_en timestamptz not null default now(),
  eliminado_en   timestamptz,
  unique (id, paciente_id),
  foreign key (prescripcion_id, paciente_id) references public.prescripcion (id, paciente_id)
);
comment on column public.horario_toma.dias_semana is '0 = domingo.';

create table public.dosis_programada (
  id                    uuid primary key,
  paciente_id           uuid not null references public.paciente (id),
  horario_toma_id       uuid not null,
  fecha_hora_programada public.momento_local not null,
  creado_en      timestamptz not null default now(),
  actualizado_en timestamptz not null default now(),
  eliminado_en   timestamptz,
  unique (horario_toma_id, fecha_hora_programada),
  unique (id, paciente_id),
  foreign key (horario_toma_id, paciente_id) references public.horario_toma (id, paciente_id)
);
comment on column public.dosis_programada.id is
  'UUID v5 de (horario_toma_id, fecha_hora_programada), para que dos celulares generen la misma dosis (spec 005c).';

create table public.registro_toma (
  id                    uuid primary key,
  paciente_id           uuid not null references public.paciente (id),
  dosis_programada_id   uuid not null,
  estado_toma_codigo    text not null references public.estado_toma (codigo),
  hora_real             public.momento_local,
  motivo_omision_codigo text references public.motivo_omision (codigo),
  registrado_por        uuid not null references public.usuario (id),
  fuente                text not null check (fuente in ('paciente', 'observado')),
  creado_en      timestamptz not null default now(),
  actualizado_en timestamptz not null default now(),
  eliminado_en   timestamptz,
  -- El id de la dosis deriva de su fecha: la anonimización (spec 021) lo reemplaza y los registros lo siguen.
  foreign key (dosis_programada_id, paciente_id) references public.dosis_programada (id, paciente_id) on update cascade
);

create table public.cita (
  id                   uuid primary key,
  paciente_id          uuid not null references public.paciente (id),
  especialidad_codigo  text references public.especialidad (codigo),
  medico               text,
  lugar                text,
  fecha_hora           public.momento_local not null,
  recordatorio_minutos integer,
  notas                text,
  registrado_por       uuid references public.usuario (id),
  creado_en      timestamptz not null default now(),
  actualizado_en timestamptz not null default now(),
  eliminado_en   timestamptz
);

create table public.registro_estado (
  id                  uuid primary key,
  paciente_id         uuid not null references public.paciente (id),
  estado_motor_codigo text not null references public.estado_motor (codigo),
  ocurrido_en         public.momento_local not null,
  registrado_por      uuid not null references public.usuario (id),
  fuente              text not null check (fuente in ('paciente', 'observado')),
  creado_en      timestamptz not null default now(),
  actualizado_en timestamptz not null default now(),
  eliminado_en   timestamptz,
  unique (id, paciente_id)
);

create table public.aviso_acompanante (
  id                 uuid primary key,
  paciente_id        uuid not null references public.paciente (id),
  usuario_id         uuid not null references public.usuario (id),
  registro_estado_id uuid not null,
  enviado_en         public.momento_local not null,
  visto_en           public.momento_local,
  creado_en      timestamptz not null default now(),
  actualizado_en timestamptz not null default now(),
  eliminado_en   timestamptz,
  foreign key (registro_estado_id, paciente_id) references public.registro_estado (id, paciente_id)
);
comment on column public.aviso_acompanante.usuario_id is 'Quien recibe el aviso.';

-- ============ Cuestionarios (los definen los especialistas) ============

create table public.instrumento (
  id                      text primary key,
  codigo                  text not null,
  nombre                  text not null,
  version                 integer not null,
  tipo_instrumento_codigo text not null references public.tipo_instrumento (codigo),
  frecuencia              text,
  quien_responde          text,
  licencia                text,
  provisional             boolean not null default false,
  activo                  boolean not null default true,
  creado_en      timestamptz not null default now(),
  actualizado_en timestamptz not null default now(),
  eliminado_en   timestamptz,
  unique (codigo, version)
);

create table public.pregunta (
  id                    text primary key,
  instrumento_id        text not null references public.instrumento (id),
  orden                 integer not null,
  texto                 text not null,
  tipo_respuesta_codigo text not null references public.tipo_respuesta (codigo),
  minimo                numeric,
  maximo                numeric,
  etiqueta_minimo       text,
  etiqueta_maximo       text,
  obligatoria           boolean not null default true,
  creado_en      timestamptz not null default now(),
  actualizado_en timestamptz not null default now(),
  eliminado_en   timestamptz
);

create table public.opcion_respuesta (
  id          text primary key,
  pregunta_id text not null references public.pregunta (id),
  orden       integer not null,
  etiqueta    text not null,
  valor       numeric,
  creado_en      timestamptz not null default now(),
  actualizado_en timestamptz not null default now(),
  eliminado_en   timestamptz,
  unique (id, pregunta_id)
);

create table public.aplicacion (
  id             uuid primary key,
  instrumento_id text not null references public.instrumento (id),
  paciente_id    uuid not null references public.paciente (id),
  registrado_por uuid not null references public.usuario (id),
  fuente         text not null check (fuente in ('paciente', 'observado')),
  completado_en  public.momento_local not null,
  puntaje        numeric,
  creado_en      timestamptz not null default now(),
  actualizado_en timestamptz not null default now(),
  eliminado_en   timestamptz,
  unique (id, paciente_id)
);

create table public.respuesta (
  id             uuid primary key,
  paciente_id    uuid not null references public.paciente (id),
  aplicacion_id  uuid not null,
  pregunta_id    text not null references public.pregunta (id),
  opcion_id      text,
  valor_numerico numeric,
  valor_texto    text,
  creado_en      timestamptz not null default now(),
  actualizado_en timestamptz not null default now(),
  eliminado_en   timestamptz,
  foreign key (aplicacion_id, paciente_id) references public.aplicacion (id, paciente_id),
  foreign key (opcion_id, pregunta_id) references public.opcion_respuesta (id, pregunta_id)
);

-- ============ Contenido y directorio ============

create table public.contenido (
  id                    text primary key,
  tipo_contenido_codigo text not null references public.tipo_contenido (codigo),
  titulo                text not null,
  resumen               text,
  enlace                text,
  fuente                text,
  anio                  integer,
  duracion_min          integer,
  estado_publicacion    text not null check (estado_publicacion in ('borrador', 'revisado', 'publicado')),
  revisado_por          text,
  publicado_en          public.momento_local,
  creado_en      timestamptz not null default now(),
  actualizado_en timestamptz not null default now(),
  eliminado_en   timestamptz
);

create table public.contacto_directorio (
  id                 text primary key,
  categoria_codigo   text not null references public.categoria_directorio (codigo),
  nombre             text not null,
  descripcion        text,
  telefono           text,
  horario            text,
  estado_codigo      text references public.estado (codigo),
  sitio_web          text,
  verificado_en      public.momento_local,
  estado_publicacion text not null check (estado_publicacion in ('borrador', 'revisado', 'publicado')),
  creado_en      timestamptz not null default now(),
  actualizado_en timestamptz not null default now(),
  eliminado_en   timestamptz
);

create table public.reporte_contacto (
  id          uuid primary key,
  contacto_id text not null references public.contacto_directorio (id),
  usuario_id  uuid references public.usuario (id),
  comentario  text,
  creado_en      timestamptz not null default now(),
  actualizado_en timestamptz not null default now(),
  eliminado_en   timestamptz
);

-- ============ Auditoría e investigación ============

create table public.bitacora_acceso (
  id          uuid primary key default gen_random_uuid(),
  usuario_id  uuid references public.usuario (id),
  paciente_id uuid references public.paciente (id),
  accion      text not null,
  tabla       text not null,
  registro_id text,
  ocurrido_en timestamptz not null default now(),
  creado_en      timestamptz not null default now(),
  actualizado_en timestamptz not null default now(),
  eliminado_en   timestamptz
);

create table public.exportacion_investigacion (
  id            uuid primary key default gen_random_uuid(),
  fecha         public.momento_local not null,
  version       text not null,
  participantes integer not null,
  aprobado_por  text,
  creado_en      timestamptz not null default now(),
  actualizado_en timestamptz not null default now(),
  eliminado_en   timestamptz
);

-- ============ Índices ============

create index ix_dosis_paciente_fecha on public.dosis_programada (paciente_id, fecha_hora_programada);
create index ix_registro_dosis on public.registro_toma (dosis_programada_id, creado_en);
create index ix_aplicacion_paciente on public.aplicacion (paciente_id, instrumento_id, completado_en);
create index ix_vinculo_usuario on public.vinculo_acompanante (usuario_id, estado_vinculo);
create index ix_estado_paciente on public.registro_estado (paciente_id, ocurrido_en);
create index ix_aviso_usuario on public.aviso_acompanante (usuario_id, visto_en);

-- Los usan las reglas de acceso en cada consulta.
-- Una cuenta tiene un solo perfil de paciente: un registro repetido no parte sus datos en dos.
create unique index ux_paciente_usuario on public.paciente (usuario_id) where eliminado_en is null;
-- Una persona acompaña a un paciente con un solo vínculo activo.
create unique index ux_vinculo_activo on public.vinculo_acompanante (paciente_id, usuario_id)
  where estado_vinculo = 'activo' and eliminado_en is null;
-- Una sola respuesta vigente por pregunta en cada cuestionario contestado.
create unique index ux_respuesta_vigente on public.respuesta (aplicacion_id, pregunta_id) where eliminado_en is null;
-- Dos invitaciones sin usar nunca comparten código.
create unique index ux_invitacion_sin_usar on public.invitacion (codigo_hash) where usado_en is null;

-- La sincronización (005c) baja por paciente lo que cambió desde la última vez.
create index ix_prescripcion_cambios on public.prescripcion (paciente_id, actualizado_en);
create index ix_horario_toma_cambios on public.horario_toma (paciente_id, actualizado_en);
create index ix_dosis_programada_cambios on public.dosis_programada (paciente_id, actualizado_en);
create index ix_registro_toma_cambios on public.registro_toma (paciente_id, actualizado_en);
create index ix_cita_cambios on public.cita (paciente_id, actualizado_en);
create index ix_registro_estado_cambios on public.registro_estado (paciente_id, actualizado_en);
create index ix_aviso_acompanante_cambios on public.aviso_acompanante (paciente_id, actualizado_en);
create index ix_aplicacion_cambios on public.aplicacion (paciente_id, actualizado_en);
create index ix_respuesta_cambios on public.respuesta (paciente_id, actualizado_en);

-- Búsqueda de hijos por su padre.
create index ix_horario_prescripcion on public.horario_toma (prescripcion_id);
create index ix_respuesta_aplicacion on public.respuesta (aplicacion_id);
create index ix_aviso_registro on public.aviso_acompanante (registro_estado_id);
create index ix_consentimiento_usuario on public.consentimiento (usuario_id, registrado_en);
create index ix_pregunta_instrumento on public.pregunta (instrumento_id);
create index ix_opcion_pregunta on public.opcion_respuesta (pregunta_id);
create index ix_bitacora_paciente on public.bitacora_acceso (paciente_id, ocurrido_en);

-- ============ Marcas de tiempo ============

-- creado_en respeta la hora del celular (una dosis registrada sin internet conserva su momento), pero nunca
-- acepta una hora futura. actualizado_en y eliminado_en siempre son la hora de la base.
create function interno.marcas_de_tiempo() returns trigger
language plpgsql set search_path = '' as $$
begin
  if tg_op = 'INSERT' then
    new.creado_en := least(coalesce(new.creado_en, now()), now());
    if new.eliminado_en is not null then new.eliminado_en := now(); end if;
  else
    new.creado_en := old.creado_en;
    if new.eliminado_en is not null then new.eliminado_en := coalesce(old.eliminado_en, now()); end if;
  end if;
  new.actualizado_en := now();
  return new;
end $$;

-- Todas las tablas con columnas comunes. Los nombres t1, t2... fijan el orden en que corren los disparadores.
do $$
declare t text;
begin
  for t in
    select c.table_name from information_schema.columns c
     where c.table_schema = 'public' and c.column_name = 'actualizado_en'
  loop
    execute format('create trigger t9_marcas_de_tiempo before insert or update on public.%I
                      for each row execute function interno.marcas_de_tiempo()', t);
  end loop;
end $$;
