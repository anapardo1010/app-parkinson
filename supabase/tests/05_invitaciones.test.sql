begin;
\ir comun/personas.psql
select plan(26);

-- Códigos que las pruebas necesitan recordar entre personas.
create table prueba.codigos (nombre text primary key, codigo text, expira_en timestamptz);
grant select, insert on prueba.codigos to authenticated;
create function prueba.codigo(n text) returns text language sql stable as $$ select codigo from prueba.codigos where nombre = n $$;
grant execute on function prueba.codigo(text) to authenticated;

select prueba.entrar('beto');
select throws_ok($$ select * from crear_invitacion(prueba.id('pac-ana'), 'solo_ver') $$, '42501', null, 'un acompañante no puede invitar');
select prueba.entrar('ana');
select throws_ok($$ select * from crear_invitacion(prueba.id('pac-elsa'), 'solo_ver') $$, '42501', null, 'nadie invita a nombre de otro paciente');
insert into prueba.codigos select n, c.* from unnest(array['uno', 'vencido', 'mejora', 'bloqueado']) n,
  lateral crear_invitacion(prueba.id('pac-ana'), case n when 'mejora' then 'ver_registrar' else 'solo_ver' end) c;
select matches(prueba.codigo('uno'), '^[A-HJ-NP-Z2-9]{6}$', 'el código tiene 6 caracteres fáciles de leer');
select is((select expira_en from prueba.codigos where nombre = 'uno'), now() + interval '48 hours', 'el código dura 48 horas');
select throws_ok('select * from invitacion', '42501', null, 'la app no puede leer las invitaciones');
select results_eq($$ select resultado from canjear_invitacion(prueba.codigo('uno')) $$, array['es_su_paciente'], 'el paciente no se acompaña a sí mismo');

select prueba.servidor();
select is_empty($$ select 1 from invitacion i, prueba.codigos c where to_jsonb(i)::text like '%' || c.codigo || '%' $$, 'el código no se guarda, solo su huella');
select ok(exists (select 1 from invitacion where codigo_hash = encode(sha256(convert_to(prueba.codigo('uno'), 'UTF8')), 'hex')), 'la huella corresponde al código');
update invitacion set expira_en = now() where codigo_hash = interno.huella(prueba.codigo('vencido'));

-- Canje.
select prueba.entrar('fabio');
select results_eq($$ select resultado from canjear_invitacion(prueba.codigo('vencido')) $$, array['codigo_vencido'], 'un código vencido falla');
select ok(not puede_ver(prueba.id('pac-ana')), 'un canje fallido no da acceso');
select results_eq($$ select resultado, paciente_id from canjear_invitacion(' ' || lower(left(prueba.codigo('uno'), 3)) || ' ' || right(prueba.codigo('uno'), 3)) $$,
  $$ values ('ok', prueba.id('pac-ana')) $$, 'se acepta en minúsculas y con espacio');
select ok(puede_ver(prueba.id('pac-ana')) and not puede_registrar(prueba.id('pac-ana')), 'el vínculo respeta el permiso de la invitación');
select results_eq($$ select resultado from canjear_invitacion(prueba.codigo('uno')) $$, array['ok'], 'si se perdió la respuesta, repetir el canje no falla');
select is((select count(*) from vinculo_acompanante where usuario_id = prueba.id('fabio')), 1::bigint, 'repetir no duplica el vínculo');
select results_eq($$ select resultado from canjear_invitacion(prueba.codigo('mejora')) $$, array['ok'], 'quien ya acompaña puede canjear otro código');
select ok(puede_registrar(prueba.id('pac-ana')) and (select count(*) = 1 from vinculo_acompanante where usuario_id = prueba.id('fabio')),
  'recibe el permiso nuevo en el mismo vínculo');

select prueba.entrar('elsa');
select results_eq($$ select resultado from canjear_invitacion(prueba.codigo('uno')) $$, array['codigo_usado'], 'un código usado falla para otra persona');

-- Un vínculo retirado no revive con el código anterior.
select prueba.entrar('ana');
update vinculo_acompanante set estado_vinculo = 'retirado' where usuario_id = prueba.id('fabio');
select prueba.entrar('fabio');
select results_eq($$ select resultado from canjear_invitacion(prueba.codigo('bloqueado')) $$, array['codigo_vencido'], 'al retirar a alguien vencen los códigos sin usar');
select results_eq($$ select resultado from canjear_invitacion(prueba.codigo('uno')) $$, array['codigo_usado'], 'un código usado no devuelve un acceso retirado');

-- Paciente en bloqueo.
select prueba.servidor();
update invitacion set expira_en = now() + interval '1 hour' where codigo_hash = interno.huella(prueba.codigo('bloqueado'));
update paciente set bloqueado_en = now() where id = prueba.id('pac-ana');
select prueba.entrar('dora');
select results_eq($$ select resultado from canjear_invitacion(prueba.codigo('bloqueado')) $$, array['codigo_invalido'], 'en bloqueo no se aceptan acompañantes');
select prueba.servidor();
update paciente set bloqueado_en = null where id = prueba.id('pac-ana');

-- Límite: Dora lleva 1 fallo; con 4 más se detiene, aunque el siguiente código sea bueno.
select prueba.entrar('dora');
select results_eq($$ select r.resultado from generate_series(1, 4) n, lateral canjear_invitacion('ZZZZZ' || n) r $$,
  array['codigo_invalido', 'codigo_invalido', 'codigo_invalido', 'codigo_invalido'], 'un código inventado falla');
select results_eq($$ select resultado from canjear_invitacion(prueba.codigo('bloqueado')) $$, array['demasiados_intentos'], 'tras 5 fallos hay que esperar');
select prueba.servidor();
update interno.intento_invitacion set ocurrido_en = now() - interval '61 minutes';
select prueba.entrar('dora');
select results_eq($$ select resultado from canjear_invitacion(prueba.codigo('bloqueado')) $$, array['ok'], 'pasada una hora se puede intentar de nuevo');
select results_eq($$ select resultado from canjear_invitacion(null) $$, array['codigo_invalido'], 'un código vacío falla sin error');

-- Sin registro completo.
select prueba.servidor();
insert into auth.users (id, email) values (prueba.id('gema'), 'gema@ejemplo.invalid');
select prueba.entrar('gema');
select throws_ok($$ select * from canjear_invitacion('ABCDEF') $$, '42501', 'Primero complete su registro.', 'hay que tener cuenta para canjear');
select prueba.servidor();
set local role anon;
select throws_ok($$ select * from canjear_invitacion('ABCDEF') $$, '42501', null, 'sin sesión no se puede canjear');
reset role;

select * from finish();
rollback;
