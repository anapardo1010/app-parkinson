-- Las mismas situaciones que tests/permisos.test.ts, aplicadas por la base.
begin;
\ir comun/personas.psql
select plan(43);

create function prueba.registrar(paciente text) returns text language sql immutable as $$
  select format('insert into registro_toma (id, paciente_id, dosis_programada_id, estado_toma_codigo)
                 values (gen_random_uuid(), %L, %L, ''tomada'')', prueba.id('pac-' || paciente), prueba.id('dos-' || paciente)) $$;
grant execute on function prueba.registrar(text) to authenticated;

select prueba.entrar('ana');
select ok(puede_ver(prueba.id('pac-ana')) and puede_registrar(prueba.id('pac-ana')) and puede_administrar(prueba.id('pac-ana')),
  'el paciente ve, registra y administra lo suyo');
select lives_ok(prueba.registrar('ana'), 'el paciente registra su dosis');
select ok(not puede_ver(prueba.id('pac-elsa')), 'un paciente no ve a otro');
select is((select count(*) from dosis_programada), 1::bigint, 'el paciente solo recibe sus dosis');
select is((select count(*) from paciente), 1::bigint, 'el paciente solo recibe su perfil');
select throws_ok(prueba.registrar('elsa'), '42501', null, 'un paciente no registra dosis de otro');

select prueba.entrar('beto');
select ok(puede_ver(prueba.id('pac-ana')) and puede_registrar(prueba.id('pac-ana')), 'un acompañante con permiso ve y registra');
select ok(not puede_administrar(prueba.id('pac-ana')), 'un acompañante no administra');
select is((select count(*) from dosis_programada), 1::bigint, 'el acompañante ve las dosis de quien acompaña');
select lives_ok(prueba.registrar('ana'), 'el acompañante con permiso registra una dosis');

select prueba.entrar('carla');
select ok(puede_ver(prueba.id('pac-ana')) and not puede_registrar(prueba.id('pac-ana')), 'el acompañante de solo lectura ve pero no registra');
select is((select count(*) from registro_toma), 2::bigint, 'el de solo lectura ve los registros');
select throws_ok(prueba.registrar('ana'), '42501', null, 'el de solo lectura no puede insertar');
update registro_toma set eliminado_en = now();
select is((select count(*) from registro_toma where eliminado_en is not null), 0::bigint, 'el de solo lectura no puede deshacer');

select prueba.entrar('dora');
select ok(not puede_ver(prueba.id('pac-ana')) and not puede_registrar(prueba.id('pac-ana')), 'un vínculo retirado pierde el acceso');
select is_empty('select 1 from registro_toma', 'un vínculo retirado no recibe registros');
select throws_ok(prueba.registrar('ana'), '42501', null, 'un vínculo retirado no registra');
select is((select estado_vinculo from vinculo_acompanante), 'retirado', 'quien fue retirado puede saber que lo retiraron');

select prueba.entrar('fabio');
select ok(not puede_ver(prueba.id('pac-ana')), 'un desconocido no ve nada');
select is_empty(
  $$ select 1 from dosis_programada union all select 1 from registro_toma union all select 1 from paciente
     union all select 1 from prescripcion union all select 1 from vinculo_acompanante $$, 'un desconocido no recibe ninguna fila');
select is((select array_agg(nombre) from usuario), array['Fabio'], 'cada quien ve solo su propia cuenta');

-- Retirar a un acompañante.
select prueba.entrar('beto');
update vinculo_acompanante set estado_vinculo = 'retirado' where id = prueba.id('vin-carla');
select is((select estado_vinculo from vinculo_acompanante where id = prueba.id('vin-carla')), 'activo', 'un acompañante no puede retirar a otro');
select prueba.entrar('ana');
update vinculo_acompanante set estado_vinculo = 'retirado' where id = prueba.id('vin-carla');
select ok((select revocado_en is not null from vinculo_acompanante where id = prueba.id('vin-carla')), 'al retirar, la base anota cuándo');
select throws_ok($$ update vinculo_acompanante set estado_vinculo = 'activo' where id = prueba.id('vin-carla') $$, '42501', null,
  'un vínculo retirado no se reactiva');
select throws_ok($$ update vinculo_acompanante set usuario_id = prueba.id('fabio') where id = prueba.id('vin-beto') $$, '42501', null,
  'un vínculo no se puede pasar a otra persona');
select throws_ok($$ insert into vinculo_acompanante (paciente_id, usuario_id, permiso_codigo, estado_vinculo)
  values (prueba.id('pac-ana'), prueba.id('fabio'), 'ver_registrar', 'activo') $$, '42501', null, 'un vínculo solo nace de una invitación');
select prueba.entrar('carla');
select ok(not puede_ver(prueba.id('pac-ana')), 'al retirarla, pierde el acceso en ese momento');

-- Nombres sin correo ni teléfono.
select prueba.entrar('beto');
select set_eq($$ select nombre from personas_de_paciente(prueba.id('pac-ana')) $$, array['Ana', 'Beto', 'Carla', 'Dora'],
  'un acompañante ve los nombres de quienes acompañan');
select prueba.entrar('fabio');
select is_empty($$ select nombre from personas_de_paciente(prueba.id('pac-ana')) $$, 'un desconocido no ve los nombres');

-- Alta de un paciente.
select results_eq(
  $$ insert into paciente (id, usuario_id, nombre_preferido) values (prueba.id('pac-fabio'), prueba.id('fabio'), 'Fabio') returning nombre_preferido $$,
  array['Fabio'], 'una persona crea su perfil y lo recibe de vuelta');
select throws_ok($$ insert into paciente (id, usuario_id, nombre_preferido) values (gen_random_uuid(), prueba.id('ana'), 'X') $$,
  '42501', null, 'nadie crea un perfil a nombre de otra persona');

-- Consentimientos: solo el paciente decide sobre la investigación.
select prueba.entrar('beto');
select throws_ok($$ insert into consentimiento (id, usuario_id, paciente_id, tipo_consentimiento_codigo, documento_legal_id, otorgado)
  values (gen_random_uuid(), prueba.id('beto'), prueba.id('pac-ana'), 'investigacion', 'doc-investigacion-v1', true) $$,
  '42501', null, 'un acompañante no decide sobre la investigación');
select lives_ok($$ insert into consentimiento (id, usuario_id, tipo_consentimiento_codigo, documento_legal_id, otorgado)
  values (gen_random_uuid(), prueba.id('beto'), 'aviso_privacidad', 'doc-aviso-v1', true) $$, 'un acompañante acepta su propio aviso');
select throws_ok($$ insert into consentimiento (id, usuario_id, tipo_consentimiento_codigo, documento_legal_id, otorgado)
  values (gen_random_uuid(), prueba.id('ana'), 'aviso_privacidad', 'doc-aviso-v1', true) $$, '42501', null, 'nadie acepta por otra persona');
select prueba.entrar('ana');
select lives_ok($$ insert into consentimiento (id, usuario_id, paciente_id, tipo_consentimiento_codigo, documento_legal_id, otorgado)
  values (gen_random_uuid(), prueba.id('ana'), prueba.id('pac-ana'), 'investigacion', 'doc-investigacion-v1', false) $$,
  'el paciente decide sobre la investigación');
select throws_ok($$ update consentimiento set otorgado = true $$, '42501', null, 'el historial de consentimientos no se cambia');

-- Avisos de off: solo a quien el paciente eligió.
insert into registro_estado (id, paciente_id, estado_motor_codigo, ocurrido_en) values (prueba.id('off'), prueba.id('pac-ana'), 'off', '2026-01-02T10:00');
select lives_ok($$ insert into aviso_acompanante (id, paciente_id, usuario_id, registro_estado_id, enviado_en)
  values (prueba.id('aviso'), prueba.id('pac-ana'), prueba.id('beto'), prueba.id('off'), '2026-01-02T10:00') $$, 'se avisa al acompañante elegido');
select throws_ok($$ insert into aviso_acompanante (id, paciente_id, usuario_id, registro_estado_id, enviado_en)
  values (gen_random_uuid(), prueba.id('pac-ana'), prueba.id('fabio'), prueba.id('off'), '2026-01-02T10:00') $$, '42501', null,
  'no se avisa a quien no acompaña');
select throws_ok($$ update aviso_acompanante set visto_en = '2026-01-02T10:05' $$, '42501', null, 'nadie marca como visto el aviso de otro');
select prueba.entrar('beto');
select lives_ok($$ update aviso_acompanante set visto_en = '2026-01-02T10:05' $$, 'quien recibe el aviso lo marca como visto');

-- Cancelación en bloqueo (spec 013).
select throws_ok($$ insert into paciente (id, usuario_id, nombre_preferido, bloqueado_en) values (gen_random_uuid(), prueba.id('beto'), 'Beto', now()) $$,
  '42501', null, 'la app no puede poner el bloqueo');
select prueba.servidor();
update paciente set bloqueado_en = now() where id = prueba.id('pac-ana');
select prueba.entrar('beto');
select ok(not puede_ver(prueba.id('pac-ana')) and not puede_registrar(prueba.id('pac-ana')), 'en bloqueo, los acompañantes pierden el acceso');
select prueba.entrar('ana');
select ok(puede_ver(prueba.id('pac-ana')), 'en bloqueo, el paciente conserva el suyo');

select * from finish();
rollback;
