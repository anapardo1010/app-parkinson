begin;
\ir comun/personas.psql
select plan(16);

select is(
  (select array_agg(t order by t) from unnest(array[
    'usuario', 'paciente', 'vinculo_acompanante', 'invitacion', 'documento_legal', 'consentimiento',
    'medicamento', 'prescripcion', 'horario_toma', 'dosis_programada', 'registro_toma', 'cita',
    'instrumento', 'pregunta', 'opcion_respuesta', 'aplicacion', 'respuesta',
    'contenido', 'contacto_directorio', 'reporte_contacto', 'bitacora_acceso', 'exportacion_investigacion',
    'registro_estado', 'aviso_acompanante', 'dispositivo', 'envio_aviso', 'ticket_push', 'nota_consulta',
    'parentesco', 'permiso', 'estado_toma', 'motivo_omision', 'unidad_dosis', 'especialidad', 'tipo_consentimiento',
    'tipo_contenido', 'categoria_directorio', 'estado', 'tipo_instrumento', 'tipo_respuesta', 'estado_motor']) t),
  (select array_agg(tablename::text order by tablename::text) from pg_tables where schemaname = 'public'),
  'están las 28 tablas del modelo y los 13 catálogos, y ninguna otra');

select is_empty(
  $$ select schemaname, tablename from pg_tables where schemaname in ('public', 'interno') and not rowsecurity $$,
  'ninguna tabla queda sin Row Level Security');
select is_empty(
  $$ select tablename, policyname from pg_policies where schemaname in ('public', 'interno') and cmd in ('DELETE', 'ALL') $$,
  'ninguna política permite borrar');
select is_empty(
  $$ select t.tablename, r.rol, p.priv from pg_tables t, unnest(array['anon', 'authenticated', 'service_role']) r(rol),
            unnest(array['DELETE', 'TRUNCATE']) p(priv)
      where t.schemaname in ('public', 'interno') and has_table_privilege(r.rol, format('%I.%I', t.schemaname, t.tablename), p.priv) $$,
  'nadie tiene privilegio de borrar, ni siquiera service_role');
select is_empty(
  $$ select t.tablename, p.priv from pg_tables t, unnest(array['SELECT', 'INSERT', 'UPDATE']) p(priv)
      where t.schemaname in ('public', 'interno') and has_table_privilege('anon', format('%I.%I', t.schemaname, t.tablename), p.priv) $$,
  'sin sesión no se puede leer ni escribir ninguna tabla');
select is_empty(
  $$ select tablename, policyname from pg_policies where schemaname = 'public' and cmd = 'UPDATE' and with_check is null $$,
  'toda política de cambio revisa también el resultado');
select is(
  (select array_agg(p.proname::text order by p.proname) from pg_proc p
    where p.pronamespace = 'public'::regnamespace and has_function_privilege('anon', p.oid, 'EXECUTE')),
  array['latido', 'soltar_token'], 'sin sesión solo se puede llamar latido y soltar_token (015)');
select is_empty(
  $$ select p.proname from pg_proc p where p.pronamespace in ('public'::regnamespace, 'interno'::regnamespace)
      and not coalesce(p.proconfig::text like '%search_path=%', false) $$,
  'toda función fija su search_path');
select is_empty(
  $$ select c.relname from pg_class c where c.relnamespace = 'public'::regnamespace and c.relkind = 'r'
      and has_table_privilege('authenticated', c.oid, 'UPDATE')
      and not exists (select 1 from pg_trigger g where g.tgrelid = c.oid and g.tgname = 't2_solo_columnas') $$,
  'toda tabla que la app puede cambiar limita sus columnas');

select col_is_unique('public', 'dosis_programada', array['horario_toma_id', 'fecha_hora_programada'], 'una dosis por horario y momento');

-- Una fila hija no puede apuntar a datos de otro paciente.
select throws_ok(
  $$ insert into dosis_programada (id, paciente_id, horario_toma_id, fecha_hora_programada)
     values (gen_random_uuid(), prueba.id('pac-ana'), prueba.id('hor-elsa'), '2026-01-03T08:00') $$,
  '23503', null, 'la dosis y su horario son del mismo paciente');
select prueba.entrar('ana');
select throws_ok(
  $$ insert into registro_toma (id, paciente_id, dosis_programada_id, estado_toma_codigo)
     values (gen_random_uuid(), prueba.id('pac-ana'), prueba.id('dos-elsa'), 'tomada') $$,
  '23503', null, 'el registro y su dosis son del mismo paciente');

-- Fechas y marcas de tiempo.
select throws_ok(
  $$ insert into registro_estado (id, paciente_id, estado_motor_codigo, ocurrido_en)
     values (gen_random_uuid(), prueba.id('pac-ana'), 'off', '2026-01-02T08:00:00Z') $$,
  '23514', null, 'la hora de la persona no lleva zona');
insert into registro_estado (id, paciente_id, estado_motor_codigo, ocurrido_en, creado_en, actualizado_en) values
  (prueba.id('est-antes'), prueba.id('pac-ana'), 'off', '2026-01-02T08:00', '2026-01-02T14:00:00Z', '2020-01-01T00:00:00Z'),
  (prueba.id('est-futuro'), prueba.id('pac-ana'), 'on', '2026-01-02T09:00', now() + interval '1 year', null);
select is((select creado_en from registro_estado where id = prueba.id('est-antes')), '2026-01-02T14:00:00Z'::timestamptz,
  'creado_en conserva la hora en que se registró sin internet');
select is((select creado_en from registro_estado where id = prueba.id('est-futuro')), now(), 'creado_en nunca es una hora futura');
select is((select actualizado_en from registro_estado where id = prueba.id('est-antes')), now(), 'actualizado_en lo pone la base');

select * from finish();
rollback;
