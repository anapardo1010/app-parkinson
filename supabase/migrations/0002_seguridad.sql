-- Spec 005a · Quién puede ver y registrar, y lo que la app no puede falsificar.
-- Mismas reglas que src/features/permisos/permisos.ts, pero aplicadas por la base.

-- ============ Bloqueo por cancelación ============

-- Las usan las políticas. Están en interno para que la API no permita preguntar por la cuenta de otra persona.
create function interno.cuenta_bloqueada(usuario_id uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.usuario u where u.id = cuenta_bloqueada.usuario_id and u.bloqueado_en is not null);
$$;
create function interno.paciente_bloqueado(paciente_id uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.paciente p left join public.usuario u on u.id = p.usuario_id
                  where p.id = paciente_bloqueado.paciente_id and (p.bloqueado_en is not null or u.bloqueado_en is not null));
$$;

-- Para que el celular sepa que debe dejar de sincronizar y vaciar los datos (spec 005c).
create function public.cuenta_bloqueada() returns boolean
language sql stable security definer set search_path = '' as $$ select interno.cuenta_bloqueada(auth.uid()) $$;

-- Primer paso de una cancelación. Solo la ejecuta el servidor. Repetirla conserva la primera fecha.
create function public.bloquear_cuenta(usuario_id uuid) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not exists (select 1 from public.usuario u where u.id = bloquear_cuenta.usuario_id) then
    raise exception 'La cuenta no existe.' using errcode = 'P0002';
  end if;
  update public.usuario u set bloqueado_en = now() where u.id = bloquear_cuenta.usuario_id and u.bloqueado_en is null;
  if not found then return; end if;
  update public.paciente p set bloqueado_en = now() where p.usuario_id = bloquear_cuenta.usuario_id and p.bloqueado_en is null;
  update public.invitacion i set expira_en = now()
    from public.paciente p
   where p.id = i.paciente_id and p.usuario_id = bloquear_cuenta.usuario_id and i.usado_en is null and i.expira_en > now();
  insert into public.bitacora_acceso (usuario_id, paciente_id, accion, tabla, registro_id)
  values (auth.uid(), (select p.id from public.paciente p where p.usuario_id = bloquear_cuenta.usuario_id and p.eliminado_en is null),
          'bloquear', 'usuario', bloquear_cuenta.usuario_id::text);
end $$;

-- ============ Funciones de acceso ============

-- El propio paciente, o un acompañante con vínculo activo. Con cualquiera de las dos cuentas en bloqueo, nadie.
create function public.puede_ver(paciente_id uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.paciente p
     where p.id = puede_ver.paciente_id and p.eliminado_en is null
       and not interno.paciente_bloqueado(p.id) and not interno.cuenta_bloqueada((select auth.uid()))
       and (p.usuario_id = (select auth.uid())
            or exists (
                  select 1 from public.vinculo_acompanante v
                   where v.paciente_id = p.id and v.usuario_id = (select auth.uid())
                     and v.estado_vinculo = 'activo' and v.eliminado_en is null)));
$$;

-- Igual que puede_ver, pero el acompañante necesita el permiso ver_registrar.
create function public.puede_registrar(paciente_id uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.paciente p
     where p.id = puede_registrar.paciente_id and p.eliminado_en is null
       and not interno.paciente_bloqueado(p.id) and not interno.cuenta_bloqueada((select auth.uid()))
       and (p.usuario_id = (select auth.uid())
            or exists (
                  select 1 from public.vinculo_acompanante v
                   where v.paciente_id = p.id and v.usuario_id = (select auth.uid())
                     and v.estado_vinculo = 'activo' and v.eliminado_en is null
                     and v.permiso_codigo = 'ver_registrar')));
$$;

-- Solo el paciente administra a sus acompañantes y su participación en investigación.
create function public.puede_administrar(paciente_id uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.paciente p
     where p.id = puede_administrar.paciente_id and p.eliminado_en is null and p.usuario_id = (select auth.uid())
       and not interno.paciente_bloqueado(p.id));
$$;

-- Nombres de quienes acompañan o acompañaron a un paciente, para mostrar "registrado por".
-- Existe para no abrir la tabla usuario, que también guarda correo y teléfono.
create function public.personas_de_paciente(paciente_id uuid) returns table (id uuid, nombre text)
language sql stable security definer set search_path = '' as $$
  select u.id, u.nombre from public.usuario u
   where public.puede_ver(personas_de_paciente.paciente_id) and u.bloqueado_en is null
     and u.id in (
       select p.usuario_id from public.paciente p where p.id = personas_de_paciente.paciente_id
       union
       select v.usuario_id from public.vinculo_acompanante v where v.paciente_id = personas_de_paciente.paciente_id);
$$;

-- La llama GitHub cada 3 días para que el plan gratuito no pause el proyecto. No lee ningún dato.
create function public.latido() returns timestamptz
language sql stable set search_path = '' as $$ select now() $$;

-- ============ Disparadores ============

-- registrado_por y fuente los calcula la base e ignora lo que mande la app.
-- Sin sesión (tareas del servidor) se respeta el valor recibido.
create function interno.autoria() returns trigger
language plpgsql set search_path = '' as $$
begin
  if auth.uid() is null then return new; end if;
  new.registrado_por := auth.uid();
  if tg_argv[0] = 'con_fuente' then
    new.fuente := case when public.puede_administrar(new.paciente_id) then 'paciente' else 'observado' end;
  end if;
  return new;
end $$;

-- Desde la app solo se pueden cambiar las columnas que recibe como argumentos. Lo eliminado no se recupera.
create function interno.solo_columnas() returns trigger
language plpgsql set search_path = '' as $$
begin
  if current_user not in ('anon', 'authenticated') then return new; end if;
  if (to_jsonb(new) - tg_argv - 'actualizado_en') is distinct from (to_jsonb(old) - tg_argv - 'actualizado_en') then
    raise exception 'En % solo se puede cambiar: %.', tg_table_name, array_to_string(tg_argv, ', ')
      using errcode = '42501';
  end if;
  if old.eliminado_en is not null and new.eliminado_en is null then
    raise exception 'Un registro eliminado no se recupera: agregue uno nuevo.' using errcode = '42501';
  end if;
  return new;
end $$;

-- Un vínculo solo puede pasar a retirado. Para volver a acompañar hace falta otra invitación.
create function interno.cuidar_vinculo() returns trigger
language plpgsql set search_path = '' as $$
begin
  if new.estado_vinculo <> old.estado_vinculo and new.estado_vinculo <> 'retirado' then
    raise exception 'Un vínculo solo puede pasar a retirado.' using errcode = '42501';
  end if;
  new.revocado_en := case when new.estado_vinculo = 'retirado' then coalesce(old.revocado_en, now()) end;
  return new;
end $$;

-- "Visto" lo marca quien recibe el aviso; retirarlo (deshacer un off) lo hace quien puede registrar.
create function interno.cuidar_aviso() returns trigger
language plpgsql set search_path = '' as $$
begin
  if current_user not in ('anon', 'authenticated') then return new; end if;
  if new.visto_en is distinct from old.visto_en and old.usuario_id is distinct from auth.uid() then
    raise exception 'Solo quien recibe el aviso puede marcarlo como visto.' using errcode = '42501';
  end if;
  if new.eliminado_en is distinct from old.eliminado_en and not public.puede_registrar(old.paciente_id) then
    raise exception 'No tiene permiso para retirar este aviso.' using errcode = '42501';
  end if;
  return new;
end $$;

-- El consentimiento vigente es el más reciente: una fecha futura (celular con el reloj mal) dejaría sin efecto
-- una revocación posterior.
create function interno.fecha_de_consentimiento() returns trigger
language plpgsql set search_path = '' as $$
begin
  new.registrado_en := least(coalesce(new.registrado_en, now()), now());
  return new;
end $$;

-- Escrituras de alguien que no es el paciente.
create function interno.anotar_bitacora() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null or public.puede_administrar(new.paciente_id) then return null; end if;
  insert into public.bitacora_acceso (usuario_id, paciente_id, accion, tabla, registro_id)
  values (auth.uid(), new.paciente_id,
          case when tg_op = 'INSERT' then 'crear'
               when old.eliminado_en is null and new.eliminado_en is not null then 'deshacer'
               else 'actualizar' end,
          tg_table_name, new.id::text);
  return null;
end $$;

-- ============ Asignación de disparadores ============

do $$
declare t text;
begin
  foreach t in array array['registro_toma', 'registro_estado', 'aplicacion'] loop
    execute format('create trigger t1_autoria before insert on public.%I for each row execute function interno.autoria(''con_fuente'')', t);
  end loop;
  foreach t in array array['prescripcion', 'cita'] loop
    execute format('create trigger t1_autoria before insert on public.%I for each row execute function interno.autoria()', t);
  end loop;

  -- Registros clínicos: solo se deshacen. respuesta no está: se deshace su aplicacion completa.
  foreach t in array array['dosis_programada', 'registro_toma', 'cita', 'registro_estado', 'aplicacion'] loop
    execute format('create trigger t2_solo_columnas before update on public.%I for each row execute function interno.solo_columnas(''eliminado_en'')', t);
  end loop;

  foreach t in array array['prescripcion', 'horario_toma', 'dosis_programada', 'registro_toma', 'cita', 'registro_estado',
                           'aviso_acompanante', 'aplicacion', 'respuesta', 'vinculo_acompanante'] loop
    execute format('create trigger t5_bitacora after insert or update on public.%I for each row execute function interno.anotar_bitacora()', t);
  end loop;
end $$;

create trigger t2_solo_columnas before update on public.usuario for each row
  execute function interno.solo_columnas('nombre', 'correo', 'telefono');
create trigger t2_solo_columnas before update on public.paciente for each row
  execute function interno.solo_columnas('nombre_preferido', 'anio_nacimiento', 'sexo', 'estado_codigo', 'anio_diagnostico');
create trigger t2_solo_columnas before update on public.prescripcion for each row
  execute function interno.solo_columnas('dosis_cantidad', 'unidad_codigo', 'indicaciones', 'fecha_fin', 'eliminado_en');
create trigger t2_solo_columnas before update on public.horario_toma for each row
  execute function interno.solo_columnas('hora', 'dias_semana', 'eliminado_en');
create trigger t2_solo_columnas before update on public.vinculo_acompanante for each row
  execute function interno.solo_columnas('estado_vinculo', 'revocado_en', 'avisar_off', 'parentesco_codigo');
create trigger t2_solo_columnas before update on public.aviso_acompanante for each row
  execute function interno.solo_columnas('visto_en', 'eliminado_en');
create trigger t3_cuidar_vinculo before update on public.vinculo_acompanante for each row
  execute function interno.cuidar_vinculo();
create trigger t1_fecha before insert on public.consentimiento for each row
  execute function interno.fecha_de_consentimiento();
create trigger t3_cuidar_aviso before update on public.aviso_acompanante for each row
  execute function interno.cuidar_aviso();

-- ============ Privilegios: se parte de cero y se da solo lo necesario ============

revoke all on all tables in schema public from anon, authenticated;
revoke all on all tables in schema public from service_role;
grant select, insert, update on all tables in schema public to service_role;
revoke execute on all functions in schema public, interno from public, anon, authenticated;

-- Lo mismo para lo que creen las migraciones siguientes.
alter default privileges in schema public revoke all on tables from anon, authenticated;
alter default privileges in schema public revoke all on tables from service_role;
alter default privileges in schema public grant select, insert, update on tables to service_role;
alter default privileges in schema public revoke execute on functions from anon, authenticated;
alter default privileges revoke execute on functions from public;

grant execute on function public.puede_ver(uuid), public.puede_registrar(uuid), public.puede_administrar(uuid),
  public.personas_de_paciente(uuid) to authenticated;
grant usage on schema interno to authenticated;
grant execute on function interno.cuenta_bloqueada(uuid), interno.paciente_bloqueado(uuid), public.cuenta_bloqueada() to authenticated;
revoke execute on function public.bloquear_cuenta(uuid) from public, anon, authenticated;
grant execute on function public.bloquear_cuenta(uuid) to service_role;
grant execute on function public.latido() to anon, authenticated;

-- ============ Row Level Security ============

do $$
declare t text;
begin
  for t in select tablename from pg_catalog.pg_tables where schemaname = 'public' loop
    execute format('alter table public.%I enable row level security', t);
  end loop;

  -- Catálogos y lo que publica el equipo: solo lectura.
  foreach t in array array['parentesco', 'permiso', 'estado_toma', 'motivo_omision', 'unidad_dosis', 'especialidad',
                           'tipo_consentimiento', 'tipo_contenido', 'categoria_directorio', 'estado', 'tipo_instrumento',
                           'tipo_respuesta', 'estado_motor', 'documento_legal', 'medicamento', 'instrumento', 'pregunta',
                           'opcion_respuesta'] loop
    execute format('grant select on public.%I to authenticated', t);
    execute format('create policy leer on public.%I for select to authenticated using (true)', t);
  end loop;
  foreach t in array array['contenido', 'contacto_directorio'] loop
    execute format('grant select on public.%I to authenticated', t);
    execute format('create policy leer_publicado on public.%I for select to authenticated using (estado_publicacion = ''publicado'')', t);
  end loop;

  -- Tablas de salud. Qué columnas se pueden cambiar lo decide interno.solo_columnas.
  foreach t in array array['prescripcion', 'horario_toma', 'dosis_programada', 'registro_toma', 'cita', 'registro_estado',
                           'aplicacion'] loop
    execute format('grant select, insert, update on public.%I to authenticated', t);
    execute format('create policy ver on public.%I for select to authenticated using (public.puede_ver(paciente_id))', t);
    execute format('create policy registrar on public.%I for insert to authenticated with check (public.puede_registrar(paciente_id))', t);
    execute format('create policy cambiar on public.%I for update to authenticated
                      using (public.puede_registrar(paciente_id)) with check (public.puede_registrar(paciente_id))', t);
  end loop;
end $$;

-- Las respuestas heredan la autoría de su aplicacion: solo las agrega quien la contestó, y las preguntas tienen que
-- ser de ese cuestionario. No se cambian ni se deshacen sueltas.
grant select, insert on public.respuesta to authenticated;
create policy ver on public.respuesta for select to authenticated using (public.puede_ver(paciente_id));
create policy registrar on public.respuesta for insert to authenticated
  with check (public.puede_registrar(paciente_id) and exists (
    select 1 from public.aplicacion a join public.pregunta p on p.instrumento_id = a.instrumento_id
     where a.id = respuesta.aplicacion_id and p.id = respuesta.pregunta_id and a.registrado_por = (select auth.uid())));

-- Cada quien ve y edita solo su cuenta. Los nombres de los demás salen de personas_de_paciente.
grant select, insert, update on public.usuario to authenticated;
create policy ver_propio on public.usuario for select to authenticated using (id = (select auth.uid()) and bloqueado_en is null);
create policy crear_propio on public.usuario for insert to authenticated with check (id = (select auth.uid()) and bloqueado_en is null);
create policy cambiar_propio on public.usuario for update to authenticated
  using (id = (select auth.uid()) and bloqueado_en is null) with check (id = (select auth.uid()) and bloqueado_en is null);

-- La comparación directa permite "insert ... returning": puede_ver todavía no ve la fila recién creada.
grant select, insert, update on public.paciente to authenticated;
create policy ver on public.paciente for select to authenticated
  using ((usuario_id = (select auth.uid()) and bloqueado_en is null and not interno.cuenta_bloqueada(usuario_id)) or public.puede_ver(id));
create policy crear_propio on public.paciente for insert to authenticated
  with check (usuario_id = (select auth.uid()) and bloqueado_en is null and not interno.cuenta_bloqueada(usuario_id));
create policy cambiar_propio on public.paciente for update to authenticated
  using (public.puede_administrar(id)) with check (usuario_id = (select auth.uid()));

-- Los vínculos nacen solo al canjear una invitación (0003). El acompañante sigue viendo el suyo aunque se lo
-- retiren, para que su celular sepa que debe quitar los datos. Con un bloqueo de cualquiera de los dos, desaparece.
grant select, update on public.vinculo_acompanante to authenticated;
create policy ver on public.vinculo_acompanante for select to authenticated
  using ((usuario_id = (select auth.uid()) or public.puede_ver(paciente_id))
         and not interno.paciente_bloqueado(paciente_id) and not interno.cuenta_bloqueada(usuario_id));
create policy administrar on public.vinculo_acompanante for update to authenticated
  using (public.puede_administrar(paciente_id)) with check (public.puede_administrar(paciente_id));

-- Solo se avisa a quien el paciente eligió.
grant select, insert, update on public.aviso_acompanante to authenticated;
create policy ver on public.aviso_acompanante for select to authenticated using (public.puede_ver(paciente_id));
create policy registrar on public.aviso_acompanante for insert to authenticated
  with check (public.puede_registrar(paciente_id) and visto_en is null and exists (
    select 1 from public.vinculo_acompanante v
     where v.paciente_id = aviso_acompanante.paciente_id and v.usuario_id = aviso_acompanante.usuario_id
       and v.estado_vinculo = 'activo' and v.avisar_off and v.eliminado_en is null));
create policy cambiar on public.aviso_acompanante for update to authenticated
  using (public.puede_ver(paciente_id) and (usuario_id = (select auth.uid()) or public.puede_registrar(paciente_id)))
  with check (public.puede_ver(paciente_id) and (usuario_id = (select auth.uid()) or public.puede_registrar(paciente_id)));

-- El historial de consentimientos solo se agrega. El de investigación lo decide únicamente el paciente.
grant select, insert on public.consentimiento to authenticated;
create policy ver_propio on public.consentimiento for select to authenticated
  using (usuario_id = (select auth.uid()) and not interno.cuenta_bloqueada(usuario_id));
create policy registrar_propio on public.consentimiento for insert to authenticated
  with check (usuario_id = (select auth.uid()) and not interno.cuenta_bloqueada(usuario_id) and (
    public.puede_administrar(paciente_id)
    or (tipo_consentimiento_codigo <> 'investigacion' and (paciente_id is null or public.puede_ver(paciente_id)))));

grant select, insert on public.reporte_contacto to authenticated;
create policy ver_propio on public.reporte_contacto for select to authenticated
  using (usuario_id = (select auth.uid()) and not interno.cuenta_bloqueada(usuario_id));
create policy crear_propio on public.reporte_contacto for insert to authenticated
  with check (usuario_id = (select auth.uid()) and not interno.cuenta_bloqueada(usuario_id));

-- invitacion, bitacora_acceso y exportacion_investigacion no tienen políticas ni privilegios: solo las usa el servidor.
comment on table public.invitacion is 'Sin acceso desde la app: se usa con crear_invitacion y canjear_invitacion.';
comment on table public.bitacora_acceso is 'Sin acceso desde la app: la escriben los disparadores.';
comment on table public.exportacion_investigacion is 'Sin acceso desde la app (spec 007).';
