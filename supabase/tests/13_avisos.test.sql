begin;
\ir comun/personas.psql
select plan(47);

-- Tokens ficticios con el formato de Expo.
create function prueba.token(nombre text) returns text language sql immutable as $$ select 'ExponentPushToken[' || nombre || ']' $$;
grant execute on function prueba.token(text) to anon, authenticated, service_role;
-- Todo lo de la bandeja ya pasó la espera de un minuto.
create function prueba.esperar() returns void language sql as $$ update public.envio_aviso set llego_en = now() - interval '61 seconds' where estado = 'pendiente' $$;
-- Lo que toma la función de envío, como lo haría con la llave del servidor.
create function prueba.tomar() returns table (aviso_id uuid, usuario_id uuid, nombre text, celulares int)
language plpgsql as $$
begin
  perform set_config('role', 'service_role', true);
  return query select t.aviso_id, t.usuario_id, t.nombre, jsonb_array_length(t.dispositivos) from public.tomar_avisos() t;
  perform set_config('role', 'postgres', true);
end $$;
create function prueba.off(clave text, quien text, creado timestamptz default null) returns void language plpgsql as $$
begin
  perform prueba.entrar(quien);
  insert into public.registro_estado (id, paciente_id, estado_motor_codigo, ocurrido_en)
  values (prueba.id('off-' || clave), prueba.id('pac-ana'), 'off', '2026-01-02T10:00');
  insert into public.aviso_acompanante (id, paciente_id, usuario_id, registro_estado_id, enviado_en, creado_en)
  values (prueba.id('av-' || clave), prueba.id('pac-ana'), prueba.id('beto'), prueba.id('off-' || clave), '2026-01-02T10:00', coalesce(creado, now()));
  perform prueba.servidor();
end $$;
create function prueba.estado(clave text) returns text language sql as $$
  select estado from public.envio_aviso where aviso_id = prueba.id('av-' || clave) $$;
-- Lo enviado sale de la cuenta del límite de 10 minutos.
create function prueba.hace_rato() returns void language sql as $$
  update public.envio_aviso set tomado_en = now() - interval '11 minutes', resultado_en = now() - interval '11 minutes'
   where estado in ('tomado', 'enviado') $$;

-- ============ Celulares ============

select prueba.entrar('beto');
select lives_ok($$ select registrar_dispositivo(prueba.token('beto-1'), 'android') $$, 'el acompañante registra su celular');
select lives_ok($$ select registrar_dispositivo(prueba.token('beto-1'), 'android') $$, 'registrarlo otra vez no falla');
select throws_ok($$ select registrar_dispositivo('hola', 'android') $$, '22023', null, 'un token con formato raro se rechaza');
select throws_ok($$ select registrar_dispositivo(prueba.token('x'), 'windows') $$, '22023', null, 'una plataforma desconocida se rechaza');
select throws_ok($$ select * from dispositivo $$, '42501', null, 'la app no puede leer los celulares');
select throws_ok($$ select * from envio_aviso $$, '42501', null, 'la app no puede leer la bandeja de envíos');
select throws_ok($$ select * from tomar_avisos() $$, '42501', null, 'la app no puede tomar avisos para enviar');
select throws_ok($$ select anotar_envio(gen_random_uuid(), 'enviado', null, '[]', '{}') $$, '42501', null, 'la app no puede anotar envíos');

select prueba.entrar('carla');
select registrar_dispositivo(prueba.token('carla-1'), 'android');
select prueba.entrar('dora');
select registrar_dispositivo(prueba.token('dora-1'), 'android');
-- Fabio usó primero el celular que ahora usa Beto.
select prueba.entrar('fabio');
select registrar_dispositivo(prueba.token('compartido'), 'android');
select prueba.entrar('beto');
select registrar_dispositivo(prueba.token('compartido'), 'android');
select prueba.entrar('fabio');
select soltar_dispositivo(prueba.token('beto-1'));
select prueba.servidor();

select is((select count(*)::int from dispositivo where token = prueba.token('beto-1')), 1, 'un solo renglón por cuenta y token');
select is((select array_agg(usuario_id) from dispositivo where token = prueba.token('compartido') and activo),
  array[prueba.id('beto')], 'el token pasa a la cuenta que entró después');
select is((select motivo_baja from dispositivo where token = prueba.token('compartido') and usuario_id = prueba.id('fabio')),
  'otra_cuenta', 'la cuenta anterior queda sin ese celular');
select ok((select activo from dispositivo where token = prueba.token('beto-1')), 'soltar un token ajeno no hace nada');

-- ============ A quién se avisa ============

select prueba.off('1', 'ana');
-- Avisos que la app no podría crear (la regla de la base los rechaza), pero el servidor tampoco debe mandar.
insert into aviso_acompanante (id, paciente_id, usuario_id, registro_estado_id, enviado_en) values
  (prueba.id('av-carla'), prueba.id('pac-ana'), prueba.id('carla'), prueba.id('off-1'), '2026-01-02T10:00'),
  (prueba.id('av-dora'), prueba.id('pac-ana'), prueba.id('dora'), prueba.id('off-1'), '2026-01-02T10:00');

select is((select count(*)::int from envio_aviso where estado = 'pendiente'), 3, 'cada aviso nuevo queda en la bandeja');
select is_empty($$ select * from prueba.tomar() $$, 'antes de un minuto no se manda nada (da tiempo a deshacer)');
select prueba.esperar();
select results_eq($$ select * from prueba.tomar() $$,
  $$ values (prueba.id('av-1'), prueba.id('beto'), 'Ana'::text, 2) $$,
  'solo se manda a Beto, a sus dos celulares activos');
select is(prueba.estado('1'), 'tomado', 'el aviso queda tomado');
select is((select estado from envio_aviso where aviso_id = prueba.id('av-carla')), 'sin_vinculo', 'Carla no eligió recibir avisos');
select is((select estado from envio_aviso where aviso_id = prueba.id('av-dora')), 'sin_vinculo', 'Dora ya no acompaña');
select is_empty($$ select * from prueba.tomar() $$, 'lo tomado no se vuelve a tomar');

-- La función anota el resultado: un celular ya no existe.
set local role service_role;
select lives_ok(format($$ select anotar_envio(%L, 'enviado', null, %L, %L) $$,
  prueba.id('av-1'),
  jsonb_build_array(jsonb_build_object('id', 'ticket-1', 'dispositivo_id', (select id from dispositivo where token = prueba.token('compartido') and activo))),
  array[(select id from dispositivo where token = prueba.token('beto-1'))]), 'la función anota el envío');
select prueba.servidor();
select is(prueba.estado('1'), 'enviado', 'el aviso queda enviado');
select is((select motivo_baja from dispositivo where token = prueba.token('beto-1')), 'token_invalido', 'el token que Expo rechazó se desactiva');
select is((select count(*)::int from ticket_push where aviso_id = prueba.id('av-1')), 1, 'se guarda el ticket para revisar su recibo');

-- ============ Límite, deshacer, vencidos ============

select prueba.off('2', 'ana');
select prueba.esperar();
select is_empty($$ select * from prueba.tomar() $$, 'otro off antes de 10 minutos no vuelve a sonar');
select is(prueba.estado('2'), 'limitado', 'queda anotado como limitado');

select prueba.hace_rato();
select prueba.off('3', 'ana');
select prueba.entrar('ana');
update aviso_acompanante set eliminado_en = now() where id = prueba.id('av-3');
select prueba.servidor();
select prueba.esperar();
select is_empty($$ select * from prueba.tomar() $$, 'deshacer antes del envío no manda nada');
select is(prueba.estado('3'), 'deshecho', 'queda anotado como deshecho');

-- Se registró sin internet y el celular tardó en sincronizar.
select prueba.off('4', 'ana', now() - interval '13 hours');
select prueba.esperar();
select is_empty($$ select * from prueba.tomar() $$, 'un aviso de hace más de 12 horas ya no se manda');
select is(prueba.estado('4'), 'vencido', 'queda anotado como vencido');

select prueba.off('5', 'ana');
select prueba.entrar('beto'); -- lo vio en la app antes de que sonara
update aviso_acompanante set visto_en = '2026-01-02T10:01' where id = prueba.id('av-5');
select prueba.servidor();
select prueba.esperar();
select is_empty($$ select * from prueba.tomar() $$, 'no se manda lo que ya se vio');

-- La función falló a medio camino: se reintenta después de 5 minutos.
select prueba.off('6', 'ana');
select prueba.esperar();
select is((select count(*)::int from prueba.tomar()), 1, 'se toma el aviso 6');
update envio_aviso set tomado_en = now() - interval '6 minutes' where aviso_id = prueba.id('av-6');
select is((select count(*)::int from prueba.tomar()), 1, 'un aviso tomado sin resultado se reintenta');
update envio_aviso set tomado_en = now() - interval '6 minutes', intentos = 5 where aviso_id = prueba.id('av-6');
select is_empty($$ select * from prueba.tomar() $$, 'después de 5 intentos ya no');

-- Sin celulares activos.
select prueba.hace_rato();
update envio_aviso set estado = 'fallido' where aviso_id = prueba.id('av-6');
select prueba.entrar('beto');
select soltar_dispositivo(prueba.token('compartido'));
select prueba.servidor();
select prueba.off('7', 'ana');
select prueba.esperar();
select is_empty($$ select * from prueba.tomar() $$, 'sin celulares no hay a dónde mandar');
select is(prueba.estado('7'), 'sin_dispositivo', 'queda anotado sin celular');

-- Cuenta bloqueada: ni al acompañante bloqueado ni de una persona bloqueada.
select prueba.entrar('beto');
select registrar_dispositivo(prueba.token('beto-2'), 'android');
select prueba.servidor();
select prueba.off('8', 'ana');
select bloquear_cuenta(prueba.id('beto'));
select prueba.esperar();
select is_empty($$ select * from prueba.tomar() $$, 'a una cuenta bloqueada no se le avisa');
select is(prueba.estado('8'), 'sin_vinculo', 'queda anotado sin vínculo');

-- Un aviso que ya sonó y después se deshizo no debe tapar el off de verdad que viene enseguida.
update usuario set bloqueado_en = null where id = prueba.id('beto');
select prueba.entrar('beto');
select registrar_dispositivo(prueba.token('beto-3'), 'android');
select prueba.servidor();
update envio_aviso set estado = 'fallido' where estado in ('pendiente', 'tomado');
update envio_aviso set estado = 'enviado', resultado_en = now() - interval '2 minutes' where aviso_id = prueba.id('av-6');
update aviso_acompanante set eliminado_en = now() where id = prueba.id('av-6');
select prueba.off('9', 'ana');
select prueba.esperar();
select is((select count(*)::int from prueba.tomar()), 1, 'un aviso deshecho después de sonar no cuenta para el límite');

-- Cerró sesión sin internet: después, sin sesión, se suelta el celular con solo el token.
set local role anon;
select lives_ok($$ select soltar_token(prueba.token('beto-3')) $$, 'sin sesión se puede soltar un celular con su token');
select prueba.servidor();
select ok(not (select activo from dispositivo where token = prueba.token('beto-3')), 'el celular queda sin avisos');
select is((select motivo_baja from dispositivo where token = prueba.token('beto-3')), 'cerro_sesion', 'anotado como sesión cerrada');

-- ============ Llamar a la función ============

-- Nada listo: no se llama. Se cuentan las peticiones que pg_net dejó en su cola.
update envio_aviso set estado = 'fallido' where estado in ('pendiente', 'tomado');
update ticket_push set revisado_en = now();
select vault.create_secret('http://funcion.invalid/enviar-avisos', 'avisos_url');
select vault.create_secret('secreto-de-prueba', 'avisos_secreto');
create function prueba.peticiones() returns int language sql as $$ select count(*)::int from net.http_request_queue $$;
select prueba.peticiones() as antes \gset
select interno.despachar_avisos();
select is(prueba.peticiones(), :antes, 'sin avisos listos no se llama a la función');
-- Uno listo: una petición.
update envio_aviso set estado = 'pendiente', llego_en = now() - interval '61 seconds' where aviso_id = prueba.id('av-7');
select interno.despachar_avisos();
select is(prueba.peticiones(), :antes + 1, 'con un aviso listo se llama a la función');
-- Uno que lleva más de 12 horas esperando (la función falla): ya no se insiste.
update envio_aviso set llego_en = now() - interval '13 hours' where aviso_id = prueba.id('av-7');
select interno.despachar_avisos();
select is(prueba.peticiones(), :antes + 1, 'un aviso de hace más de 12 horas ya no hace llamar a la función');

-- ============ Teléfono de la persona ============

update usuario set telefono = '2221234567' where id = prueba.id('ana');
select prueba.entrar('carla');
select is(telefono_de_paciente(prueba.id('pac-ana')), '2221234567', 'quien acompaña ve el teléfono de la persona');
select prueba.entrar('fabio');
select is(telefono_de_paciente(prueba.id('pac-ana')), null, 'un desconocido no');
select prueba.entrar('dora');
select is(telefono_de_paciente(prueba.id('pac-ana')), null, 'quien ya no acompaña tampoco');

select * from finish();
rollback;
