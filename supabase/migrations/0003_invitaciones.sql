-- Spec 005a · Invitaciones: el paciente comparte un código de 6 caracteres y el acompañante lo canjea.

-- Intentos fallidos, para frenar a quien prueba códigos al azar.
create table interno.intento_invitacion (
  id          bigint generated always as identity primary key,
  usuario_id  uuid not null references public.usuario (id),
  ocurrido_en timestamptz not null default now()
);
create index ix_intento_usuario on interno.intento_invitacion (usuario_id, ocurrido_en);
alter table interno.intento_invitacion enable row level security;

create function interno.huella(codigo text) returns text
language sql immutable set search_path = '' as $$
  select encode(sha256(convert_to(codigo, 'UTF8')), 'hex');
$$;

-- Seis caracteres sin O/0 ni I/1 (mismo alfabeto que la app). El azar sale de gen_random_uuid, que es
-- criptográfico; sus primeros 6 bytes son todos aleatorios y 256 es múltiplo de 32, así que no hay sesgo.
create function interno.codigo_al_azar() returns text
language sql volatile set search_path = '' as $$
  select string_agg(substr('ABCDEFGHJKLMNPQRSTUVWXYZ23456789', get_byte(a.bytes, n) % 32 + 1, 1), '' order by n)
    from (select uuid_send(gen_random_uuid()) as bytes) a, generate_series(0, 5) n;
$$;

-- Devuelve el código una sola vez; en la base queda solo su huella.
create function public.crear_invitacion(paciente_id uuid, permiso text)
returns table (codigo text, expira_en timestamptz)
language plpgsql security definer set search_path = '' as $$
#variable_conflict use_column
declare
  nuevo text;
  vence timestamptz := now() + interval '48 hours';
begin
  if not public.puede_administrar(crear_invitacion.paciente_id) then
    raise exception 'No tiene permiso para administrar a este paciente.' using errcode = '42501';
  end if;
  loop
    nuevo := interno.codigo_al_azar();
    insert into public.invitacion (paciente_id, codigo_hash, permiso_codigo, expira_en)
    values (crear_invitacion.paciente_id, interno.huella(nuevo), crear_invitacion.permiso, vence)
    on conflict (codigo_hash) where usado_en is null do nothing;
    exit when found;
  end loop;
  return query select nuevo, vence;
end $$;

-- resultado: ok | codigo_invalido | codigo_vencido | codigo_usado | es_su_paciente | demasiados_intentos.
-- Los fallos se devuelven en lugar de lanzarse como error: un error desharía el conteo de intentos.
create function public.canjear_invitacion(codigo text)
returns table (resultado text, paciente_id uuid, vinculo_id uuid)
language plpgsql security definer set search_path = '' as $$
#variable_conflict use_column
declare
  yo uuid := auth.uid();
  inv public.invitacion;
  pac public.paciente;
  vinculo uuid;
  fallo text;
begin
  if not exists (select 1 from public.usuario u where u.id = yo and u.eliminado_en is null) then
    raise exception 'Primero complete su registro.' using errcode = '42501';
  end if;

  if interno.cuenta_bloqueada(yo) then
    raise exception 'Esta cuenta está bloqueada.' using errcode = '42501';
  end if;

  -- Un canje a la vez por persona: así no se salta el límite con peticiones simultáneas.
  perform pg_advisory_xact_lock(hashtextextended(yo::text, 0));
  -- Límite provisional: 5 fallos por hora.
  if (select count(*) from interno.intento_invitacion i
       where i.usuario_id = yo and i.ocurrido_en > now() - interval '1 hour') >= 5 then
    return query select 'demasiados_intentos', null::uuid, null::uuid;
    return;
  end if;

  select * into inv from public.invitacion i
   where i.codigo_hash = interno.huella(upper(regexp_replace(canjear_invitacion.codigo, '[^A-Za-z0-9]', '', 'g')))
     and i.eliminado_en is null
   order by (i.usado_en is null) desc, i.creado_en desc limit 1
   for update;
  select * into pac from public.paciente p where p.id = inv.paciente_id;

  if inv.id is null or pac.eliminado_en is not null or interno.paciente_bloqueado(pac.id) then
    fallo := 'codigo_invalido';
  elsif pac.usuario_id = yo then
    return query select 'es_su_paciente', null::uuid, null::uuid;
    return;
  elsif inv.usado_en is not null then
    -- Si se perdió la respuesta por mala conexión, quien ya lo canjeó recibe el mismo vínculo.
    select v.id into vinculo from public.vinculo_acompanante v
     where inv.usado_por = yo and v.paciente_id = inv.paciente_id and v.usuario_id = yo
       and v.estado_vinculo = 'activo' and v.eliminado_en is null;
    if vinculo is not null then
      return query select 'ok', inv.paciente_id, vinculo;
      return;
    end if;
    fallo := 'codigo_usado';
  elsif inv.expira_en <= now() then
    fallo := 'codigo_vencido';
  end if;

  if fallo is not null then
    insert into interno.intento_invitacion (usuario_id) values (yo);
    return query select fallo, null::uuid, null::uuid;
    return;
  end if;

  update public.invitacion i set usado_en = now(), usado_por = yo where i.id = inv.id;
  -- Quien ya acompaña a esta persona conserva su vínculo y recibe el permiso de la invitación nueva.
  insert into public.vinculo_acompanante (paciente_id, usuario_id, permiso_codigo, estado_vinculo)
  values (inv.paciente_id, yo, inv.permiso_codigo, 'activo')
  on conflict (paciente_id, usuario_id) where estado_vinculo = 'activo' and eliminado_en is null
  do update set permiso_codigo = excluded.permiso_codigo
  returning id into vinculo;
  return query select 'ok', inv.paciente_id, vinculo;
end $$;

-- Retirar a alguien vence los códigos sin usar de ese paciente: si no, podría volver a entrar con uno que ya conocía.
create function interno.vencer_invitaciones() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  update public.invitacion i set expira_en = now()
   where i.paciente_id = new.paciente_id and i.usado_en is null and i.expira_en > now();
  return null;
end $$;
create trigger t6_vencer_invitaciones after update on public.vinculo_acompanante for each row
  when (old.estado_vinculo <> 'retirado' and new.estado_vinculo = 'retirado')
  execute function interno.vencer_invitaciones();

revoke execute on function public.crear_invitacion(uuid, text), public.canjear_invitacion(text) from public, anon;
grant execute on function public.crear_invitacion(uuid, text), public.canjear_invitacion(text) to authenticated;
