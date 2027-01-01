-- La autoría no se falsifica, los registros clínicos no se cambian y nada se borra.
begin;
\ir comun/personas.psql
select plan(23);

select prueba.entrar('ana');
insert into registro_toma (id, paciente_id, dosis_programada_id, estado_toma_codigo, hora_real, registrado_por, fuente)
values (prueba.id('toma-ana'), prueba.id('pac-ana'), prueba.id('dos-ana'), 'tomada', '2026-01-02T08:02', prueba.id('beto'), 'observado');
select results_eq($$ select registrado_por, fuente from registro_toma where id = prueba.id('toma-ana') $$,
  $$ values (prueba.id('ana'), 'paciente') $$, 'lo que registra el paciente queda a su nombre aunque la app mande otra cosa');

select prueba.entrar('beto');
insert into registro_toma (id, paciente_id, dosis_programada_id, estado_toma_codigo, registrado_por, fuente)
values (prueba.id('toma-beto'), prueba.id('pac-ana'), prueba.id('dos-ana'), 'tarde', prueba.id('ana'), 'paciente');
insert into registro_estado (id, paciente_id, estado_motor_codigo, ocurrido_en, registrado_por, fuente)
values (prueba.id('est-beto'), prueba.id('pac-ana'), 'off', '2026-01-02T10:00', prueba.id('ana'), 'paciente');
insert into aplicacion (id, instrumento_id, paciente_id, completado_en, puntaje, registrado_por, fuente)
values (prueba.id('apl-beto'), 'animo-diario-v1', prueba.id('pac-ana'), '2026-01-02T10:00', 4, prueba.id('ana'), 'paciente');
insert into cita (id, paciente_id, especialidad_codigo, fecha_hora, registrado_por)
values (prueba.id('cita-beto'), prueba.id('pac-ana'), 'neurologia', '2026-02-01T10:00', prueba.id('ana'));
insert into prescripcion (id, paciente_id, medicamento_id, dosis_cantidad, unidad_codigo, fecha_inicio, registrado_por)
values (prueba.id('presc-beto'), prueba.id('pac-ana'), 'med-rasagilina', 1, 'tableta', '2026-01-02', prueba.id('ana'));
select results_eq($$ select registrado_por, fuente from registro_toma where id = prueba.id('toma-beto')
    union all select registrado_por, fuente from registro_estado where id = prueba.id('est-beto')
    union all select registrado_por, fuente from aplicacion where id = prueba.id('apl-beto') $$,
  $$ values (prueba.id('beto'), 'observado'), (prueba.id('beto'), 'observado'), (prueba.id('beto'), 'observado') $$,
  'lo que registra un acompañante queda como observado y a su nombre');
select results_eq($$ select registrado_por from cita union all select registrado_por from prescripcion where id = prueba.id('presc-beto') $$,
  $$ values (prueba.id('beto')), (prueba.id('beto')) $$, 'citas y medicamentos también guardan quién los registró');

-- Reenviar el mismo registro no duplica ni falla (005c).
select lives_ok($$ insert into registro_toma (id, paciente_id, dosis_programada_id, estado_toma_codigo)
  values (prueba.id('toma-beto'), prueba.id('pac-ana'), prueba.id('dos-ana'), 'tarde') on conflict (id) do nothing $$,
  'subir dos veces el mismo registro no falla');

-- Ningún registro clínico se puede cambiar.
select throws_ok($$ update registro_toma set fuente = 'paciente' where id = prueba.id('toma-beto') $$, '42501', null, 'fuente no se cambia después');
select throws_ok($$ update registro_toma set registrado_por = prueba.id('ana') where id = prueba.id('toma-beto') $$, '42501', null, 'registrado_por no se cambia después');
select throws_ok($$ update registro_toma set estado_toma_codigo = 'no_tomada' $$, '42501', null, 'una toma no se cambia');
select throws_ok($$ update registro_estado set ocurrido_en = '2026-01-02T11:00' $$, '42501', null, 'un off no se cambia');
select throws_ok($$ update aplicacion set puntaje = 1 $$, '42501', null, 'un cuestionario no se cambia');
select throws_ok($$ update dosis_programada set fecha_hora_programada = '2026-01-02T09:00' $$, '42501', null, 'una dosis programada no se cambia');
select throws_ok($$ update registro_toma set paciente_id = prueba.id('pac-elsa') $$, '42501', null, 'un registro no cambia de paciente');
select throws_ok($$ update registro_toma set eliminado_en = now(), hora_real = null $$, '42501', null, 'deshacer no permite cambiar algo más');

-- Deshacer.
select lives_ok($$ update registro_toma set eliminado_en = '2020-01-01T00:00:00Z' where id = prueba.id('toma-beto') $$, 'deshacer sí se puede');
select is((select eliminado_en from registro_toma where id = prueba.id('toma-beto')), now(), 'la hora de deshacer la pone la base');
select lives_ok($$ update registro_toma set eliminado_en = '2020-01-01T00:00:00Z' where id = prueba.id('toma-beto') $$, 'reenviar "deshacer" no falla');
select throws_ok($$ update registro_toma set eliminado_en = null where id = prueba.id('toma-beto') $$, '42501', null, 'lo deshecho no se recupera');

-- Lo editable.
select lives_ok($$ update prescripcion set dosis_cantidad = 0.5, fecha_fin = '2026-03-01' where id = prueba.id('presc-beto') $$, 'una prescripción se puede ajustar');
select throws_ok($$ update prescripcion set medicamento_id = 'med-amantadina' $$, '42501', null, 'cambiar de medicamento es una prescripción nueva');
select lives_ok($$ update horario_toma set hora = '09:00' $$, 'un horario se puede cambiar');
select prueba.entrar('ana');
select lives_ok($$ update paciente set anio_nacimiento = 1955 $$, 'el paciente edita su perfil');
select throws_ok($$ update paciente set bloqueado_en = now() $$, '42501', null, 'la app no cambia el bloqueo');

-- Nadie borra.
select throws_ok('delete from registro_toma', '42501', null, 'el paciente no puede borrar');
select prueba.servidor();
set local role service_role;
select throws_ok('delete from registro_toma', '42501', null, 'el servidor de la app tampoco puede borrar');
reset role;

select * from finish();
rollback;
