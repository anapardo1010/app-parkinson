begin;
\ir comun/personas.psql
select plan(4);

select prueba.entrar('ana');
insert into registro_estado (id, paciente_id, estado_motor_codigo, ocurrido_en) values (prueba.id('est-ana'), prueba.id('pac-ana'), 'off', '2026-01-02T10:00');
select prueba.servidor();
select is_empty('select 1 from bitacora_acceso', 'lo que hace el paciente con sus datos no se anota');

select prueba.entrar('beto');
insert into registro_estado (id, paciente_id, estado_motor_codigo, ocurrido_en) values (prueba.id('est-beto'), prueba.id('pac-ana'), 'on', '2026-01-02T11:00');
update registro_estado set eliminado_en = now() where id = prueba.id('est-beto');
update horario_toma set hora = '09:00' where id = prueba.id('hor-ana');
select throws_ok('select * from bitacora_acceso', '42501', null, 'la app no lee la bitácora');
select throws_ok($$ insert into bitacora_acceso (accion, tabla) values ('crear', 'x') $$, '42501', null, 'la app no escribe en la bitácora');
select prueba.servidor();
select set_eq($$ select usuario_id, paciente_id, accion, tabla, registro_id from bitacora_acceso $$,
  $$ values (prueba.id('beto'), prueba.id('pac-ana'), 'crear', 'registro_estado', prueba.id('est-beto')::text),
            (prueba.id('beto'), prueba.id('pac-ana'), 'deshacer', 'registro_estado', prueba.id('est-beto')::text),
            (prueba.id('beto'), prueba.id('pac-ana'), 'actualizar', 'horario_toma', prueba.id('hor-ana')::text) $$,
  'cada escritura de un acompañante queda anotada');

select * from finish();
rollback;
