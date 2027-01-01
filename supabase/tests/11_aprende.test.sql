-- Fuentes de Aprende (spec 020).
begin;
\ir comun/personas.psql
select plan(4);

select prueba.entrar('ana');
select results_eq($$ select id, enlace from contenido where tipo_contenido_codigo = 'fuente' $$,
  $$ values ('fuente-resignificando', 'https://www.youtube.com/channel/UCHXudmvU6djvgN0ZvgCqgHg') $$, 'la app recibe el podcast con su canal');
select is_empty($$ select id from contenido where tipo_contenido_codigo in ('video', 'articulo', 'novedad') $$, 'no hay contenido ficticio');
select throws_ok($$ update contenido set enlace = 'https://otro.ejemplo' where id = 'fuente-resignificando' $$, '42501', null, 'las fuentes no se cambian desde la app');

-- Retirar una fuente: con eliminado_en sigue llegando, y así el celular se entera.
select prueba.servidor();
update contenido set eliminado_en = now() where id = 'fuente-resignificando';
select prueba.entrar('ana');
select isnt((select eliminado_en from contenido where id = 'fuente-resignificando'), null, 'una fuente retirada llega marcada al celular');

select * from finish();
rollback;
