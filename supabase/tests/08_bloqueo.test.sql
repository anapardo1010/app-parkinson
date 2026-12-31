-- Cancelación en bloqueo (punto 12, docs/legal/investigacion.md §9) y lo que necesita la futura anonimización (021).
begin;
\ir comun/personas.psql
select plan(29);

-- Aquí Carla también puede registrar: el bloqueo debe detenerla aunque tenga el permiso completo.
update vinculo_acompanante set permiso_codigo = 'ver_registrar' where id = prueba.id('vin-carla');
insert into registro_toma (id, paciente_id, dosis_programada_id, estado_toma_codigo, registrado_por, fuente)
values (prueba.id('toma-beto'), prueba.id('pac-ana'), prueba.id('dos-ana'), 'tomada', prueba.id('beto'), 'observado');
insert into consentimiento (id, usuario_id, tipo_consentimiento_codigo, documento_legal_id, otorgado)
select gen_random_uuid(), prueba.id(n), 'aviso_privacidad', 'doc-aviso-v1', true from unnest(array['ana', 'beto']) n;
insert into contacto_directorio (id, categoria_codigo, nombre, estado_publicacion) values ('y', 'hospital', 'Y', 'publicado');
insert into reporte_contacto (id, contacto_id, usuario_id) select gen_random_uuid(), 'y', prueba.id(n) from unnest(array['ana', 'beto']) n;

-- Cuántas filas recibe esta persona en cada tabla con datos de personas.
create function prueba.visibles() returns bigint language sql as $$
  select (select count(*) from usuario) + (select count(*) from paciente) + (select count(*) from vinculo_acompanante)
       + (select count(*) from prescripcion) + (select count(*) from horario_toma) + (select count(*) from dosis_programada)
       + (select count(*) from registro_toma) + (select count(*) from consentimiento) + (select count(*) from reporte_contacto) $$;
create function prueba.registrar() returns text language sql immutable as $$
  select format('insert into registro_toma (id, paciente_id, dosis_programada_id, estado_toma_codigo)
                 values (gen_random_uuid(), %L, %L, ''tomada'')', prueba.id('pac-ana'), prueba.id('dos-ana')) $$;
create table prueba.codigos (nombre text primary key, codigo text);
grant select, insert on prueba.codigos to authenticated;
grant execute on function prueba.visibles(), prueba.registrar() to authenticated;

-- La app no bloquea ni desbloquea.
select prueba.entrar('ana');
insert into prueba.codigos select 'ana', codigo from crear_invitacion(prueba.id('pac-ana'), 'solo_ver');
select throws_ok($$ select bloquear_cuenta(prueba.id('ana')) $$, '42501', null, 'la app no puede bloquear una cuenta');
select throws_ok($$ update usuario set bloqueado_en = now() $$, '42501', null, 'tampoco cambiando la columna de la cuenta');
select throws_ok($$ update paciente set bloqueado_en = now() $$, '42501', null, 'ni la del expediente');
select ok(not cuenta_bloqueada(), 'una cuenta normal no está bloqueada');

-- Bloqueo de un acompañante: la paciente conserva todo lo suyo.
select prueba.servidor();
set local role service_role;
select lives_ok($$ select bloquear_cuenta(prueba.id('beto')) $$, 'el servidor bloquea una cuenta con su llave');
select prueba.entrar('beto');
select ok(cuenta_bloqueada(), 'la app puede saber que su cuenta está bloqueada');
select is(prueba.visibles(), 0::bigint, 'el acompañante bloqueado no ve nada, ni lo propio');
select throws_ok(prueba.registrar(), '42501', null, 'ni registra');
select throws_ok($$ select * from canjear_invitacion('ABCDEF') $$, '42501', 'Esta cuenta está bloqueada.', 'ni canjea códigos');
select throws_ok($$ insert into paciente (id, usuario_id, nombre_preferido) values (gen_random_uuid(), prueba.id('beto'), 'Beto') $$, '42501', null, 'ni crea un perfil');
select throws_ok($$ insert into consentimiento (id, usuario_id, tipo_consentimiento_codigo, documento_legal_id, otorgado)
  values (gen_random_uuid(), prueba.id('beto'), 'aviso_privacidad', 'doc-aviso-v1', true) $$, '42501', null, 'ni agrega consentimientos');
select throws_ok($$ insert into reporte_contacto (id, contacto_id, usuario_id) values (gen_random_uuid(), 'y', prueba.id('beto')) $$, '42501', null, 'ni reportes');
select prueba.entrar('ana');
select is((select count(*) from registro_toma), 1::bigint, 'la paciente conserva lo que él registró');
select set_eq($$ select nombre from personas_de_paciente(prueba.id('pac-ana')) $$, array['Ana', 'Carla', 'Dora'], 'su nombre ya no aparece');
select is_empty($$ select 1 from vinculo_acompanante where usuario_id = prueba.id('beto') $$, 'ni su vínculo');

-- Bloqueo de la paciente: nadie ve su expediente.
select prueba.servidor();
select bloquear_cuenta(prueba.id('ana'));
select ok((select bloqueado_en from paciente where id = prueba.id('pac-ana')) is not null, 'el expediente queda bloqueado con la cuenta');
select prueba.entrar('ana');
select is(prueba.visibles(), 0::bigint, 'la paciente bloqueada no ve nada');
select throws_ok(prueba.registrar(), '42501', null, 'ni registra');
select throws_ok($$ select * from crear_invitacion(prueba.id('pac-ana'), 'solo_ver') $$, '42501', null, 'ni invita');
select prueba.entrar('carla');
select throws_ok(prueba.registrar(), '42501', null, 'su acompañante con permiso ya no registra');
select is(prueba.visibles(), 1::bigint, 'su acompañante solo ve su propia cuenta; el vínculo desaparece');
select is_empty($$ select 1 from personas_de_paciente(prueba.id('pac-ana')) $$, 'ni los nombres');
select prueba.entrar('elsa');
select ok(puede_ver(prueba.id('pac-elsa')) and not cuenta_bloqueada(), 'otra paciente sigue igual');

-- Lo que hizo el servidor.
select prueba.servidor();
select ok((select expira_en <= now() from invitacion where codigo_hash = interno.huella((select codigo from prueba.codigos))), 'sus códigos sin usar vencen');
update usuario set bloqueado_en = '2026-01-01T00:00:00Z' where id = prueba.id('ana');
select bloquear_cuenta(prueba.id('ana'));
select is((select bloqueado_en from usuario where id = prueba.id('ana')), '2026-01-01T00:00:00Z'::timestamptz, 'bloquear dos veces conserva la primera fecha');
select set_eq($$ select accion, registro_id from bitacora_acceso $$,
  $$ values ('bloquear', prueba.id('beto')::text), ('bloquear', prueba.id('ana')::text) $$, 'cada bloqueo queda en la bitácora una vez');
select throws_ok($$ select bloquear_cuenta(gen_random_uuid()) $$, 'P0002', null, 'bloquear una cuenta que no existe avisa');

-- Para el 021: reemplazar el id de una dosis sin borrar filas ni perder sus registros.
update dosis_programada set id = prueba.id('dosis-al-azar') where id = prueba.id('dos-ana');
select is((select dosis_programada_id from registro_toma where id = prueba.id('toma-beto')), prueba.id('dosis-al-azar'), 'el registro sigue a su dosis cuando cambia el id');
select is_empty(
  $$ select conrelid::regclass from pg_constraint where contype = 'f' and confrelid = 'dosis_programada'::regclass and confupdtype <> 'c' $$,
  'toda llave hacia dosis_programada permite cambiar el id');

select * from finish();
rollback;
