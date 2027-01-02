-- Spec 006: notas para el médico. Solo se agregan; las ve quien puede ver y las escribe quien puede registrar.
begin;
\ir comun/personas.psql
select plan(12);

insert into cita (id, paciente_id, especialidad_codigo, fecha_hora, registrado_por) values
  (prueba.id('cita-ana'), prueba.id('pac-ana'), 'neurologia', '2026-02-01T10:00', prueba.id('ana')),
  (prueba.id('cita-elsa'), prueba.id('pac-elsa'), 'neurologia', '2026-02-01T10:00', prueba.id('elsa'));

create function prueba.nota(id text, cita text, texto text default '¿Puedo cambiar la hora de la pastilla?') returns text language sql immutable as $$
  select format('insert into nota_consulta (id, paciente_id, cita_id, texto, registrado_por) values (%L, %L, %L, %L, %L)',
                prueba.id(id), prueba.id('pac-ana'), case when cita is null then null else prueba.id(cita) end, texto, prueba.id('beto')) $$;
grant execute on function prueba.nota(text, text, text) to authenticated;

select prueba.entrar('ana');
select lives_ok(prueba.nota('n1', 'cita-ana'), 'la paciente agrega una nota a su cita');
select is((select registrado_por from nota_consulta where id = prueba.id('n1')), prueba.id('ana'), 'la autoría la pone la base, no la app');
select lives_ok(prueba.nota('n2', null), 'también sin cita');
select throws_ok($$ update nota_consulta set texto = 'otra cosa' $$, '42501', null, 'el texto no se cambia: se agrega otra nota');
select lives_ok($$ update nota_consulta set eliminado_en = now() where id = prueba.id('n2') $$, 'sí se puede deshacer');
select throws_ok(prueba.nota('n3', 'cita-elsa'), '23503', null, 'no apunta a la cita de otra paciente');
select throws_ok(prueba.nota('n4', 'cita-ana', repeat('a', 2001)), '23514', null, 'hasta 2000 letras');

select prueba.entrar('beto');
select lives_ok(prueba.nota('n5', 'cita-ana'), 'el acompañante con permiso agrega');
select prueba.entrar('carla');
select is((select count(*) from nota_consulta), 3::bigint, 'la acompañante de solo lectura las ve');
select throws_ok(prueba.nota('n6', 'cita-ana'), '42501', null, 'pero no agrega');
select prueba.entrar('elsa');
select is((select count(*) from nota_consulta), 0::bigint, 'otra paciente no ve nada');
select prueba.entrar('fabio');
select is((select count(*) from nota_consulta), 0::bigint, 'alguien sin vínculo tampoco');

select * from finish();
rollback;
