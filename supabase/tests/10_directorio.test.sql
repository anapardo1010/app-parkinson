-- Directorio de apoyo y reportes de datos incorrectos (spec 014).
begin;
\ir comun/personas.psql
select plan(12);

select is((select count(*) from contacto_directorio where estado_publicacion = 'publicado'), 5::bigint, 'se publican los 5 contactos del equipo');
select is_empty($$ select id from contacto_directorio where verificado_en is not null $$, 'nada dice verificado sin que alguien haya llamado');
select is_empty($$ select id from contacto_directorio where estado_publicacion = 'publicado' and telefono is null and sitio_web is null $$,
  'todo contacto publicado tiene cómo comunicarse');

select prueba.entrar('ana');
select is((select count(*) from contacto_directorio), 5::bigint, 'la app no recibe los contactos por verificar');

insert into reporte_contacto (id, contacto_id, usuario_id) values (prueba.id('rep'), 'dir-pue-casa-abue', prueba.id('ana'));
select is((select count(*) from reporte_contacto), 1::bigint, 'se puede reportar sin comentario');
select lives_ok($$ insert into reporte_contacto (id, estado_codigo, usuario_id, comentario) values (gen_random_uuid(), 'JAL', prueba.id('ana'), 'Un lugar') $$,
  'se puede sugerir un lugar en un estado sin contactos');
select throws_ok($$ insert into reporte_contacto (id, usuario_id, comentario) values (gen_random_uuid(), prueba.id('ana'), 'x') $$, '23514', null,
  'un reporte dice de qué contacto o estado habla');
select throws_ok($$ update reporte_contacto set comentario = 'otro' where id = prueba.id('rep') $$, '42501', null, 'un reporte no se reescribe');

select prueba.entrar('beto');
update reporte_contacto set eliminado_en = now() where id = prueba.id('rep');
select prueba.servidor();
select is((select eliminado_en from reporte_contacto where id = prueba.id('rep')), null, 'nadie deshace el reporte de otra persona');

select prueba.entrar('ana');
update reporte_contacto set eliminado_en = now() where id = prueba.id('rep');
select isnt((select eliminado_en from reporte_contacto where id = prueba.id('rep')), null, 'su autora sí puede deshacerlo');
select throws_ok($$ update contacto_directorio set telefono = '1' where id = 'dir-pue-casa-abue' $$, '42501', null, 'el directorio no se cambia desde la app');

-- Retirar un contacto: con eliminado_en sigue llegando, y así el celular se entera.
select prueba.servidor();
update contacto_directorio set eliminado_en = now() where id = 'dir-pue-angeles';
select prueba.entrar('ana');
select isnt((select eliminado_en from contacto_directorio where id = 'dir-pue-angeles'), null, 'un contacto retirado llega marcado al celular');

select * from finish();
rollback;
