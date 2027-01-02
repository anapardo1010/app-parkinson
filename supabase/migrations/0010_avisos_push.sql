-- Spec 015: avisos reales al acompañante (notificación push por Expo).
--
-- Cómo viaja un aviso:
--   1. El celular del paciente sube un aviso_acompanante (spec 009). Un disparador lo anota en envio_aviso con la hora
--      en que llegó al servidor.
--   2. Cada 15 segundos, pg_cron revisa si hay algo listo y solo entonces llama a la Edge Function enviar-avisos.
--   3. La función pide tomar_avisos(): aquí se decide a quién se manda. Espera un minuto desde que llegó (da tiempo a
--      "Lo registré por error": el aviso y su deshacer suben juntos), y no manda lo deshecho, lo visto, lo vencido, a
--      quien ya no debe recibirlo ni más de un aviso cada 10 minutos.
--   4. La función lo manda por Expo Push y anota el resultado con anotar_envio().
--
-- Lo anotado no lleva datos de salud: id del aviso, fechas, estado y códigos de error de Expo.
-- Los valores marcados "provisional" los puede ajustar el equipo con una migración nueva.

create extension if not exists pg_cron;
create extension if not exists pg_net with schema extensions;

-- ============ Celulares ============

create table public.dispositivo (
  id             uuid primary key default gen_random_uuid(),
  usuario_id     uuid not null references public.usuario (id),
  token          text not null,
  plataforma     text not null check (plataforma in ('android', 'ios')),
  visto_en       timestamptz not null default now(),
  activo         boolean not null default true,
  desactivado_en timestamptz,
  motivo_baja    text check (motivo_baja in ('cerro_sesion', 'token_invalido', 'otra_cuenta')),
  creado_en      timestamptz not null default now(),
  actualizado_en timestamptz not null default now(),
  eliminado_en   timestamptz,
  unique (usuario_id, token)
);
comment on table public.dispositivo is 'Celulares que reciben avisos (token de Expo Push). Sin acceso desde la app: se usa con registrar_dispositivo y soltar_dispositivo.';
-- Un celular recibe los avisos de una sola cuenta: la última que entró en él.
create unique index ux_dispositivo_token_activo on public.dispositivo (token) where activo;
create index ix_dispositivo_usuario on public.dispositivo (usuario_id) where activo;

-- ============ Bandeja de salida ============

create table public.envio_aviso (
  aviso_id       uuid primary key references public.aviso_acompanante (id),
  llego_en       timestamptz not null default now(),
  estado         text not null default 'pendiente' check (estado in (
                   'pendiente', 'tomado', 'enviado', 'fallido',
                   'deshecho', 'visto', 'sin_vinculo', 'sin_dispositivo', 'limitado', 'vencido')),
  intentos       integer not null default 0,
  tomado_en      timestamptz,
  resultado_en   timestamptz,
  detalle        text -- solo códigos de error de Expo
);
comment on table public.envio_aviso is 'Qué pasó con cada aviso push. Sin datos de salud. Sin acceso desde la app.';
create index ix_envio_aviso_pendiente on public.envio_aviso (llego_en) where estado in ('pendiente', 'tomado');
create index ix_envio_aviso_aviso_tomado on public.envio_aviso (tomado_en) where estado in ('tomado', 'enviado');

-- Expo responde primero con un ticket y, unos minutos después, con el recibo del celular.
create table public.ticket_push (
  id             text primary key,
  aviso_id       uuid not null references public.aviso_acompanante (id),
  dispositivo_id uuid not null references public.dispositivo (id),
  creado_en      timestamptz not null default now(),
  revisado_en    timestamptz,
  resultado      text
);
comment on table public.ticket_push is 'Tickets de Expo Push por revisar. Sin acceso desde la app.';
create index ix_ticket_push_sin_revisar on public.ticket_push (creado_en) where revisado_en is null;

alter table public.dispositivo enable row level security;
alter table public.envio_aviso enable row level security;
alter table public.ticket_push enable row level security;
-- Sin políticas ni privilegios para anon y authenticated: solo el servidor (0002 ya da select, insert, update a service_role).

create trigger t9_marcas_de_tiempo before insert or update on public.dispositivo
  for each row execute function interno.marcas_de_tiempo();

-- Cada aviso que llega queda en la bandeja. Los anteriores a esta migración no: nunca sonaron y ya no deben sonar.
create function interno.anotar_envio_aviso() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  insert into public.envio_aviso (aviso_id) values (new.id) on conflict do nothing;
  return null;
end $$;
create trigger t6_envio_aviso after insert on public.aviso_acompanante
  for each row execute function interno.anotar_envio_aviso();

-- ============ Funciones para la app ============

-- Registra el celular de quien entró. Si el mismo celular era de otra cuenta, deja de recibir sus avisos.
create function public.registrar_dispositivo(token text, plataforma text) returns void
language plpgsql security definer set search_path = '' as $$
declare
  yo uuid := auth.uid();
begin
  if yo is null or interno.cuenta_bloqueada(yo) or not exists (select 1 from public.usuario u where u.id = yo) then
    raise exception 'Sin cuenta.' using errcode = '42501';
  end if;
  if registrar_dispositivo.token is null or length(registrar_dispositivo.token) > 200
     or registrar_dispositivo.token !~ '^Expo(nent)?PushToken\[[^\]]+\]$' then
    raise exception 'Token no válido.' using errcode = '22023';
  end if;
  if registrar_dispositivo.plataforma is null or registrar_dispositivo.plataforma not in ('android', 'ios') then
    raise exception 'Plataforma no válida.' using errcode = '22023';
  end if;
  update public.dispositivo d set activo = false, desactivado_en = now(), motivo_baja = 'otra_cuenta'
   where d.token = registrar_dispositivo.token and d.usuario_id <> yo and d.activo;
  insert into public.dispositivo (usuario_id, token, plataforma)
  values (yo, registrar_dispositivo.token, registrar_dispositivo.plataforma)
  on conflict on constraint dispositivo_usuario_id_token_key do update
    set plataforma = excluded.plataforma, visto_en = now(), activo = true, desactivado_en = null, motivo_baja = null;
end $$;

-- Al cerrar sesión: este celular deja de recibir los avisos de esta cuenta.
create function public.soltar_dispositivo(token text) returns void
language sql security definer set search_path = '' as $$
  update public.dispositivo d set activo = false, desactivado_en = now(), motivo_baja = 'cerro_sesion'
   where d.token = soltar_dispositivo.token and d.usuario_id = (select auth.uid()) and d.activo;
$$;

-- Si cerró sesión sin internet, el celular suelta su token después, ya sin sesión: tener el token prueba que es ese
-- celular. Lo peor que alguien podría hacer con un token ajeno es callar ese celular (lo mismo que ya permite registrarlo).
create function public.soltar_token(token text) returns void
language sql security definer set search_path = '' as $$
  update public.dispositivo d set activo = false, desactivado_en = now(), motivo_baja = 'cerro_sesion'
   where d.token = soltar_token.token and d.activo;
$$;

-- Para el botón "Llamar" del aviso. Solo lo recibe quien puede ver a la persona (ella misma o un vínculo activo).
create function public.telefono_de_paciente(paciente_id uuid) returns text
language sql stable security definer set search_path = '' as $$
  select u.telefono from public.paciente p join public.usuario u on u.id = p.usuario_id
   where p.id = telefono_de_paciente.paciente_id and public.puede_ver(p.id);
$$;

-- ============ Funciones para la Edge Function (solo con la llave del servidor) ============

-- Avisos listos para mandar, con los celulares de cada destinatario. Decide y anota todo lo que no se manda.
create function public.tomar_avisos(gracia_segundos integer default 60, limite integer default 50)
returns table (aviso_id uuid, usuario_id uuid, paciente_id uuid, nombre text, dispositivos jsonb)
language plpgsql security definer set search_path = '' as $$
declare
  e record;
  decision text;
  celulares jsonb;
begin
  for e in
    select s.aviso_id, a.paciente_id, a.usuario_id, a.visto_en, a.eliminado_en, a.creado_en, r.eliminado_en as off_eliminado,
           p.nombre_preferido
      from public.envio_aviso s
      join public.aviso_acompanante a on a.id = s.aviso_id
      join public.registro_estado r on r.id = a.registro_estado_id
      join public.paciente p on p.id = a.paciente_id
     where s.llego_en <= now() - make_interval(secs => gracia_segundos)
       and (s.estado = 'pendiente'
            -- La función se cayó a medio envío: se reintenta (provisional: 5 minutos, 5 intentos).
            or (s.estado = 'tomado' and s.tomado_en < now() - interval '5 minutes' and s.intentos < 5))
     order by s.llego_en, s.aviso_id
     limit limite
     for update of s skip locked
  loop
    decision := case
      when e.eliminado_en is not null or e.off_eliminado is not null then 'deshecho'
      when e.visto_en is not null then 'visto'
      when not exists (
             select 1 from public.vinculo_acompanante v
              where v.paciente_id = e.paciente_id and v.usuario_id = e.usuario_id
                and v.estado_vinculo = 'activo' and v.avisar_off and v.eliminado_en is null)
           or interno.cuenta_bloqueada(e.usuario_id) or interno.paciente_bloqueado(e.paciente_id) then 'sin_vinculo'
      -- Se registró sin internet y el celular tardó mucho en sincronizar (provisional: 12 horas).
      when e.creado_en < now() - interval '12 hours' then 'vencido'
      -- Como mucho un aviso por persona cada 10 minutos.
      -- Uno que sonó y después se deshizo no cuenta: el acompañante debe enterarse del off de verdad.
      when exists (
             select 1 from public.envio_aviso s2 join public.aviso_acompanante a2 on a2.id = s2.aviso_id
              join public.registro_estado r2 on r2.id = a2.registro_estado_id
              where a2.paciente_id = e.paciente_id and a2.usuario_id = e.usuario_id and s2.aviso_id <> e.aviso_id
                and a2.eliminado_en is null and r2.eliminado_en is null
                and s2.estado in ('tomado', 'enviado')
                and coalesce(s2.resultado_en, s2.tomado_en) > now() - interval '10 minutes') then 'limitado'
      else null
    end;
    if decision is null then
      select jsonb_agg(jsonb_build_object('id', d.id, 'token', d.token) order by d.creado_en) into celulares
        from public.dispositivo d where d.usuario_id = e.usuario_id and d.activo;
      if celulares is null then decision := 'sin_dispositivo'; end if;
    end if;
    if decision is not null then
      update public.envio_aviso s set estado = decision, resultado_en = now() where s.aviso_id = e.aviso_id;
      continue;
    end if;
    update public.envio_aviso s set estado = 'tomado', tomado_en = now(), intentos = s.intentos + 1 where s.aviso_id = e.aviso_id;
    aviso_id := e.aviso_id;
    usuario_id := e.usuario_id;
    paciente_id := e.paciente_id;
    nombre := e.nombre_preferido;
    dispositivos := celulares;
    return next;
  end loop;
end $$;

-- Resultado de un envío. 'pendiente' = falla pasajera de Expo: se vuelve a intentar en la siguiente vuelta.
create function public.anotar_envio(aviso_id uuid, estado text, detalle text, tickets jsonb, invalidos uuid[])
returns void
language plpgsql security definer set search_path = '' as $$
begin
  if anotar_envio.estado not in ('enviado', 'fallido', 'pendiente') then
    raise exception 'Estado no válido.' using errcode = '22023';
  end if;
  update public.envio_aviso s
     set estado = case when anotar_envio.estado = 'pendiente' and s.intentos >= 5 then 'fallido' else anotar_envio.estado end,
         resultado_en = now(), detalle = left(anotar_envio.detalle, 200)
   where s.aviso_id = anotar_envio.aviso_id;
  insert into public.ticket_push (id, aviso_id, dispositivo_id)
  select t->>'id', anotar_envio.aviso_id, (t->>'dispositivo_id')::uuid
    from jsonb_array_elements(coalesce(anotar_envio.tickets, '[]')) t
  on conflict (id) do nothing;
  update public.dispositivo d set activo = false, desactivado_en = now(), motivo_baja = 'token_invalido'
   where d.id = any (coalesce(anotar_envio.invalidos, '{}')) and d.activo;
end $$;

-- Tickets con más de 15 minutos (Expo pide esperar) y menos de 24 horas (después los borra).
create function public.tickets_por_revisar(limite integer default 300)
returns table (id text, dispositivo_id uuid)
language sql stable security definer set search_path = '' as $$
  select t.id, t.dispositivo_id from public.ticket_push t
   where t.revisado_en is null and t.creado_en < now() - interval '15 minutes' and t.creado_en > now() - interval '24 hours'
   order by t.creado_en limit limite;
$$;

-- recibos: [{ "id": "...", "resultado": "ok" | código de error }]
create function public.anotar_recibos(recibos jsonb, invalidos uuid[]) returns void
language plpgsql security definer set search_path = '' as $$
begin
  update public.ticket_push t set revisado_en = now(), resultado = left(r->>'resultado', 60)
    from jsonb_array_elements(coalesce(anotar_recibos.recibos, '[]')) r
   where t.id = r->>'id';
  update public.dispositivo d set activo = false, desactivado_en = now(), motivo_baja = 'token_invalido'
   where d.id = any (coalesce(anotar_recibos.invalidos, '{}')) and d.activo;
end $$;

revoke execute on function public.registrar_dispositivo(text, text), public.soltar_dispositivo(text), public.soltar_token(text),
  public.telefono_de_paciente(uuid), public.tomar_avisos(integer, integer), public.anotar_envio(uuid, text, text, jsonb, uuid[]),
  public.tickets_por_revisar(integer), public.anotar_recibos(jsonb, uuid[]), interno.anotar_envio_aviso()
  from public, anon, authenticated;
grant execute on function public.registrar_dispositivo(text, text), public.soltar_dispositivo(text),
  public.telefono_de_paciente(uuid) to authenticated;
grant execute on function public.soltar_token(text) to anon, authenticated;
grant execute on function public.tomar_avisos(integer, integer), public.anotar_envio(uuid, text, text, jsonb, uuid[]),
  public.tickets_por_revisar(integer), public.anotar_recibos(jsonb, uuid[]) to service_role;

-- ============ Llamar a la Edge Function ============

-- La coordinadora guarda dos secretos en Vault después de desplegar la función (supabase/README.md):
--   avisos_url     https://<proyecto>.supabase.co/functions/v1/enviar-avisos
--   avisos_secreto el mismo valor que AVISOS_SECRETO de la función
-- No es la llave del servidor: pg_net guarda los encabezados mientras envía, y este secreto solo sirve para pedir una vuelta.
-- Sin ellos no hace nada (así en la base local y en las pruebas).
create function interno.despachar_avisos() returns void
language plpgsql security definer set search_path = '' as $$
declare
  url text;
  secreto text;
begin
  -- Lo que lleva más de 12 horas esperando ya no se insiste (si la función falla, no se la llama cada 15 s para siempre).
  if not exists (select 1 from public.envio_aviso s
                  where s.llego_en <= now() - interval '60 seconds' and s.llego_en > now() - interval '12 hours'
                    and (s.estado = 'pendiente' or (s.estado = 'tomado' and s.tomado_en < now() - interval '5 minutes' and s.intentos < 5)))
     and not exists (select 1 from public.ticket_push t
                      where t.revisado_en is null and t.creado_en < now() - interval '15 minutes' and t.creado_en > now() - interval '24 hours') then
    return;
  end if;
  if to_regclass('vault.decrypted_secrets') is null then return; end if;
  execute $q$ select max(decrypted_secret) filter (where name = 'avisos_url'), max(decrypted_secret) filter (where name = 'avisos_secreto')
                from vault.decrypted_secrets where name in ('avisos_url', 'avisos_secreto') $q$ into url, secreto;
  if url is null or secreto is null then return; end if;
  perform net.http_post(
    url := url,
    body := '{}'::jsonb,
    headers := jsonb_build_object('Content-Type', 'application/json', 'x-tulipan-secreto', secreto),
    timeout_milliseconds := 10000);
end $$;
revoke execute on function interno.despachar_avisos() from public, anon, authenticated;

select cron.schedule('tulipan-avisos', '15 seconds', 'select interno.despachar_avisos()');
-- pg_cron guarda cada ejecución y nunca limpia: cada 15 s son 5,760 renglones al día. Es bitácora del sistema, no datos.
select cron.schedule('tulipan-limpiar-cron', '17 3 * * *',
  $$delete from cron.job_run_details where end_time < now() - interval '2 days'$$);
