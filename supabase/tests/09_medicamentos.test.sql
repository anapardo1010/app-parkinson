-- Spec 022: lo que escribe un paciente es suyo; el catálogo general es de todos y nadie lo cambia desde la app.
begin;
\ir comun/personas.psql
select plan(27);

create function prueba.agregar(med text, paciente text, id text default null) returns text language sql immutable as $$
  select format('insert into medicamento (id, paciente_id, nombre_generico, presentacion) values (%L, %L, ''Aspirina'', ''100 mg'')',
                coalesce(id, prueba.id(med)::text), prueba.id(paciente)) $$;
create function prueba.recetar(med text, paciente text) returns text language sql immutable as $$
  select format('insert into prescripcion (id, paciente_id, medicamento_id, dosis_cantidad, unidad_codigo, fecha_inicio)
                 values (gen_random_uuid(), %L, %L, 1, ''tableta'', ''2026-01-02'')', prueba.id(paciente), prueba.id(med)) $$;
grant execute on function prueba.agregar(text, text, text), prueba.recetar(text, text) to authenticated;

-- Catálogo general.
select is((select count(*) from medicamento where paciente_id is not null), 0::bigint, 'la nube nace sin medicamentos propios');
select is((select count(*) from medicamento where not es_parkinson), 0::bigint, 'todo el catálogo es para el Parkinson');
select is((select nombre_comercial from medicamento where id = 'med-levodopa-carbidopa-250-25'), 'Sinemet', 'el catálogo trae nombres comerciales');

-- La paciente y su acompañante con permiso agregan; quien solo ve, no.
select prueba.entrar('ana');
select lives_ok(prueba.agregar('med-ana', 'pac-ana'), 'la paciente agrega un medicamento que no está en la lista');
select lives_ok(prueba.agregar('med-ana', 'pac-ana') || ' on conflict (id) do nothing', 'reenviarlo no falla');
select is((select es_parkinson from medicamento where id = prueba.id('med-ana')::text), false, 'lo escrito no cuenta como de Parkinson si no se indica');
select lives_ok(prueba.recetar('med-ana', 'pac-ana'), 'y lo usa en su tratamiento');
select prueba.entrar('beto');
select lives_ok(prueba.agregar('med-beto', 'pac-ana'), 'el acompañante con permiso también agrega');
select is((select count(*) from medicamento where paciente_id is not null), 2::bigint, 'y ve los dos');
select prueba.entrar('carla');
select is((select count(*) from medicamento where paciente_id is not null), 2::bigint, 'la acompañante de solo lectura los ve');
select throws_ok(prueba.agregar('med-carla', 'pac-ana'), '42501', null, 'la de solo lectura no agrega');

-- Nadie más.
select prueba.entrar('elsa');
select is((select count(*) from medicamento where paciente_id is not null), 0::bigint, 'otra paciente no ve los de Ana');
select ok((select count(*) from medicamento) > 6, 'pero sí el catálogo general');
select throws_ok(prueba.agregar('med-x', 'pac-ana'), '42501', null, 'ni le agrega');
select throws_ok(prueba.recetar('med-ana', 'pac-elsa'), '23503', null, 'ni usa uno de Ana en su tratamiento');
select prueba.entrar('dora');
select is((select count(*) from medicamento where paciente_id is not null), 0::bigint, 'la acompañante retirada ya no los ve');
select prueba.entrar('fabio');
select is((select count(*) from medicamento where paciente_id is not null), 0::bigint, 'un desconocido tampoco');

-- El catálogo no se toca desde la app.
select prueba.entrar('ana');
select throws_ok($$ insert into medicamento (id, nombre_generico) values (gen_random_uuid()::text, 'X') $$, '42501', null, 'la app no agrega al catálogo general');
select throws_ok(prueba.agregar('x', 'pac-ana', 'med-nuevo'), '23514', null, 'un medicamento propio no ocupa un id del catálogo');
select throws_ok($$ update medicamento set nombre_generico = 'X' $$, '42501', null, 'nada se edita');
select throws_ok($$ delete from medicamento $$, '42501', null, 'nada se borra');

-- Ni el servidor mezcla pacientes.
select prueba.servidor();
select throws_ok(prueba.recetar('med-ana', 'pac-elsa'), '23503', null, 'la prescripción y el medicamento propio son del mismo paciente');
select is((select string_agg(accion || ' ' || tabla, ', ') from bitacora_acceso where registro_id = prueba.id('med-beto')::text), 'crear medicamento',
  'lo que agrega un acompañante queda en la bitácora');

-- Citas: de la lista o escrita, una de las dos.
select prueba.entrar('ana');
select lives_ok($$ insert into cita (id, paciente_id, especialidad_otra, medico, fecha_hora)
  values (prueba.id('cita-cardio'), prueba.id('pac-ana'), 'Cardiología', repeat('a', 300), '2026-02-01T10:00') $$, 'una cita con otra especialidad');
select throws_ok($$ insert into cita (id, paciente_id, fecha_hora) values (gen_random_uuid(), prueba.id('pac-ana'), '2026-02-01T10:00') $$,
  '23514', null, 'una cita sin especialidad no se guarda');
select throws_ok($$ insert into cita (id, paciente_id, especialidad_codigo, especialidad_otra, fecha_hora)
  values (gen_random_uuid(), prueba.id('pac-ana'), 'neurologia', 'Cardiología', '2026-02-01T10:00') $$, '23514', null, 'ni con las dos');
select throws_ok($$ update cita set especialidad_otra = 'X' where id = prueba.id('cita-cardio') $$, '42501', null, 'una cita no se edita');

select * from finish();
rollback;
