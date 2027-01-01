-- Spec 002: el GDS-15 y la PAS solo los contesta la persona con Parkinson.
begin;
\ir comun/personas.psql
select plan(9);

select results_eq($$ select instrumento_id, count(*) from pregunta where instrumento_id in ('gds-15-v1', 'pas-v1') group by 1 order by 1 $$,
  $$ values ('gds-15-v1', 15::bigint), ('pas-v1', 12::bigint) $$, 'están las preguntas de las dos escalas');
select results_eq($$ select p.orden from pregunta p join opcion_respuesta o on o.pregunta_id = p.id
  where p.instrumento_id = 'gds-15-v1' and o.etiqueta = 'No' and o.valor = 1 order by 1 $$, array[1, 5, 7, 11, 13], 'en las inversas, "No" vale 1');
select is((select sum(m) from (select max(valor) m from opcion_respuesta where pregunta_id like 'pas-v1-%' group by pregunta_id) x), 48::numeric, 'la PAS llega a 48');

create function prueba.contestar(nombre text, instrumento text) returns void language sql as $$
  insert into aplicacion (id, instrumento_id, paciente_id, completado_en, puntaje, registrado_por, fuente)
  values (prueba.id(nombre || instrumento), instrumento, prueba.id('pac-ana'), '2026-01-02T10:00', 3, prueba.id('ana'), 'paciente') $$;
grant execute on function prueba.contestar(text, text) to authenticated;

select prueba.entrar('beto');
select throws_ok($$ select prueba.contestar('beto', 'gds-15-v1') $$, '42501', null, 'un acompañante no contesta el GDS-15, aunque diga que es la persona');
select throws_ok($$ select prueba.contestar('beto', 'pas-v1') $$, '42501', null, 'ni la PAS');
select lives_ok($$ select prueba.contestar('beto', 'animo-diario-v1') $$, 'el ánimo del día sí lo puede registrar');
select prueba.entrar('ana');
select lives_ok($$ select prueba.contestar('ana', 'gds-15-v1') $$, 'la persona sí lo contesta');
select lives_ok($$ insert into respuesta (id, paciente_id, aplicacion_id, pregunta_id, opcion_id, valor_numerico)
  values (gen_random_uuid(), prueba.id('pac-ana'), prueba.id('anagds-15-v1'), 'gds-15-v1-p1', 'gds-15-v1-p1-o2', 1) $$, 'con sus respuestas');
select prueba.entrar('fabio');
select throws_ok($$ select prueba.contestar('fabio', 'gds-15-v1') $$, '42501', null, 'un desconocido no');

select * from finish();
rollback;
