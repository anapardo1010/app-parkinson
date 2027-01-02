-- Cada tabla de salud contra cada tipo de persona. Si una política se afloja en una sola tabla, esto falla.
begin;
\ir comun/personas.psql
select plan(30);

insert into aplicacion (id, instrumento_id, paciente_id, registrado_por, fuente, completado_en)
values (prueba.id('apl'), 'sintomas-semanal-v1', prueba.id('pac-ana'), prueba.id('ana'), 'paciente', '2026-01-02T10:00');
insert into respuesta (id, paciente_id, aplicacion_id, pregunta_id, valor_numerico)
values (prueba.id('res'), prueba.id('pac-ana'), prueba.id('apl'), 'sintomas-semanal-v1-p1', 3);
insert into registro_toma (id, paciente_id, dosis_programada_id, estado_toma_codigo, registrado_por, fuente)
values (prueba.id('toma'), prueba.id('pac-ana'), prueba.id('dos-ana'), 'tomada', prueba.id('ana'), 'paciente');
insert into registro_estado (id, paciente_id, estado_motor_codigo, ocurrido_en, registrado_por, fuente)
values (prueba.id('off'), prueba.id('pac-ana'), 'off', '2026-01-02T10:00', prueba.id('ana'), 'paciente');
insert into cita (id, paciente_id, especialidad_codigo, fecha_hora, registrado_por) values (prueba.id('cita'), prueba.id('pac-ana'), 'neurologia', '2026-02-01T10:00', prueba.id('ana'));

-- Ejecuta y deshace. Devuelve cuántas filas tocó, o el código de error.
create function prueba.intentar(sentencia text) returns text language plpgsql as $$
declare n bigint;
begin
  execute sentencia;
  get diagnostics n = row_count;
  raise exception using errcode = 'P0999', message = n::text;
exception when sqlstate 'P0999' then return sqlerrm;
          when others then return sqlstate;
end $$;

-- Para cada tabla, un insert válido para Ana: copia de su fila con otro id.
create table prueba.tablas (tabla text primary key, alta text);
do $$
declare t text; fila jsonb;
begin
  foreach t in array array['prescripcion', 'horario_toma', 'dosis_programada', 'registro_toma', 'cita', 'registro_estado', 'aplicacion', 'respuesta'] loop
    execute format('select to_jsonb(x) from %I x where paciente_id = $1 limit 1', t) into strict fila using prueba.id('pac-ana');
    fila := fila || jsonb_build_object('id', gen_random_uuid());
    if t = 'dosis_programada' then fila := fila || '{"fecha_hora_programada": "2026-01-03T08:00"}'; end if;
    if t = 'respuesta' then fila := fila || '{"pregunta_id": "sintomas-semanal-v1-p2"}'; end if;
    insert into prueba.tablas values (t, format('insert into %I select * from jsonb_populate_record(null::%I, %L)', t, t, fila));
  end loop;
end $$;
grant select on prueba.tablas to authenticated;
grant execute on function prueba.intentar(text) to authenticated;

-- Resultado de ver, registrar y deshacer en las 8 tablas, en una línea por resultado distinto.
create function prueba.resumen() returns table (accion text, resultado text, tablas text) language sql as $$
  select a.accion, a.resultado, string_agg(a.tabla, ' ' order by a.tabla)
    from (select t.tabla, x.accion, prueba.intentar(x.sentencia) as resultado
            from prueba.tablas t, lateral (values
              ('ver', format('select 1 from %I where paciente_id = %L', t.tabla, prueba.id('pac-ana'))),
              ('registrar', t.alta),
              ('deshacer', format('update %I set eliminado_en = now()', t.tabla))) x(accion, sentencia)) a
   group by 1, 2 $$;
grant execute on function prueba.resumen() to authenticated;
create function prueba.todas() returns text language sql immutable as $$
  select 'aplicacion cita dosis_programada horario_toma prescripcion registro_estado registro_toma respuesta' $$;
create function prueba.sin_respuesta() returns text language sql immutable as $$ select replace(prueba.todas(), ' respuesta', '') $$;
grant execute on function prueba.todas(), prueba.sin_respuesta() to authenticated;

select prueba.entrar('ana');
select set_eq('select * from prueba.resumen()', $$ values ('ver', '1', prueba.todas()), ('registrar', '1', prueba.todas()),
  ('deshacer', '1', prueba.sin_respuesta()), ('deshacer', '42501', 'respuesta') $$, 'la paciente, en las 8 tablas');
select prueba.entrar('beto');
select set_eq('select * from prueba.resumen()', $$ values ('ver', '1', prueba.todas()), ('registrar', '1', prueba.sin_respuesta()),
  ('registrar', '42501', 'respuesta'), ('deshacer', '1', prueba.sin_respuesta()), ('deshacer', '42501', 'respuesta') $$,
  'el acompañante con permiso; no toca las respuestas de la paciente');
select prueba.entrar('carla');
select set_eq('select * from prueba.resumen()', $$ values ('ver', '1', prueba.todas()), ('registrar', '42501', prueba.todas()),
  ('deshacer', '0', prueba.sin_respuesta()), ('deshacer', '42501', 'respuesta') $$, 'la acompañante de solo lectura');
select prueba.entrar('dora');
select set_eq('select * from prueba.resumen()', $$ values ('ver', '0', prueba.todas()), ('registrar', '42501', prueba.todas()),
  ('deshacer', '0', prueba.sin_respuesta()), ('deshacer', '42501', 'respuesta') $$, 'la acompañante retirada');
select prueba.entrar('fabio');
select set_eq('select * from prueba.resumen()', $$ values ('ver', '0', prueba.todas()), ('registrar', '42501', prueba.todas()),
  ('deshacer', '0', prueba.sin_respuesta()), ('deshacer', '42501', 'respuesta') $$, 'un desconocido');
select is(prueba.intentar($$ update usuario set nombre = 'X' where id <> prueba.id('fabio') $$), '0', 'nadie cambia la cuenta de otro');
select is(prueba.intentar($$ update paciente set nombre_preferido = 'X' $$), '0', 'un desconocido no cambia un perfil');
select prueba.entrar('beto');
select is(prueba.intentar($$ update paciente set nombre_preferido = 'X' $$), '0', 'un acompañante no cambia el perfil');

-- Cuestionarios.
insert into aplicacion (id, instrumento_id, paciente_id, completado_en) values (prueba.id('apl-beto'), 'animo-diario-v1', prueba.id('pac-ana'), '2026-01-02T11:00');
select lives_ok($$ insert into respuesta (id, paciente_id, aplicacion_id, pregunta_id, valor_numerico)
  values (prueba.id('res-beto'), prueba.id('pac-ana'), prueba.id('apl-beto'), 'animo-diario-v1-p1', 4) $$, 'un acompañante contesta su propio cuestionario');
select lives_ok($$ insert into respuesta (id, paciente_id, aplicacion_id, pregunta_id, valor_numerico)
  values (prueba.id('res-beto'), prueba.id('pac-ana'), prueba.id('apl-beto'), 'animo-diario-v1-p1', 4) on conflict (id) do nothing $$, 'y puede reenviarlo');
select throws_ok($$ insert into respuesta (id, paciente_id, aplicacion_id, pregunta_id, valor_numerico)
  values (gen_random_uuid(), prueba.id('pac-ana'), prueba.id('apl-beto'), 'animo-diario-v1-p1', 1) $$, '23505', null, 'una respuesta vigente por pregunta');
select throws_ok($$ insert into respuesta (id, paciente_id, aplicacion_id, pregunta_id, valor_numerico)
  values (gen_random_uuid(), prueba.id('pac-ana'), prueba.id('apl-beto'), 'sintomas-semanal-v1-p1', 1) $$, '42501', null, 'la pregunta es de ese cuestionario');

-- Avisos.
select prueba.servidor();
insert into aviso_acompanante (id, paciente_id, usuario_id, registro_estado_id, enviado_en)
values (prueba.id('aviso-carla'), prueba.id('pac-ana'), prueba.id('carla'), prueba.id('off'), '2026-01-02T10:00');
create function prueba.avisar(quien text, visto text) returns text language sql immutable as $$
  select format('insert into aviso_acompanante (id, paciente_id, usuario_id, registro_estado_id, enviado_en, visto_en)
    values (gen_random_uuid(), %L, %L, %L, ''2026-01-02T10:00'', %L)', prueba.id('pac-ana'), prueba.id(quien), prueba.id('off'), visto) $$;
grant execute on function prueba.avisar(text, text) to authenticated;
select prueba.entrar('ana');
select is(prueba.intentar(prueba.avisar('beto', null)), '1', 'se avisa a quien la paciente eligió');
select is(prueba.intentar(prueba.avisar('carla', null)), '42501', 'no se avisa a quien no eligió, aunque acompañe');
select is(prueba.intentar(prueba.avisar('beto', '2026-01-02T10:01')), '42501', 'un aviso no nace como visto');
select prueba.entrar('carla');
select is(prueba.intentar(prueba.avisar('beto', null)), '42501', 'la de solo lectura no manda avisos');
select is(prueba.intentar('update aviso_acompanante set eliminado_en = now()'), '42501', 'la de solo lectura no retira avisos');
select prueba.entrar('fabio');
select is((select count(*) from aviso_acompanante), 0::bigint, 'un desconocido no ve avisos');

-- Consentimientos y reportes.
select prueba.entrar('ana');
insert into consentimiento (id, usuario_id, paciente_id, tipo_consentimiento_codigo, documento_legal_id, otorgado, registrado_en)
values (prueba.id('con'), prueba.id('ana'), prueba.id('pac-ana'), 'investigacion', 'doc-investigacion-v1', true, '2030-01-01T00:00:00Z');
select is((select registrado_en from consentimiento), now(), 'un consentimiento nunca queda con fecha futura');
select prueba.entrar('beto');
select is((select count(*) from consentimiento), 0::bigint, 'un acompañante no ve los consentimientos de la paciente');
select is(prueba.intentar($$ insert into consentimiento (id, usuario_id, tipo_consentimiento_codigo, documento_legal_id, otorgado)
  values (gen_random_uuid(), prueba.id('beto'), 'investigacion', 'doc-investigacion-v1', true) $$), '42501', 'investigación siempre va ligada a la paciente');
select prueba.servidor();
insert into contacto_directorio (id, categoria_codigo, nombre, estado_publicacion) values ('x', 'hospital', 'X', 'borrador'), ('y', 'hospital', 'Y', 'publicado');
insert into contenido (id, tipo_contenido_codigo, titulo, estado_publicacion) values ('x', 'video', 'X', 'borrador');
insert into reporte_contacto (id, contacto_id, usuario_id) values (gen_random_uuid(), 'y', prueba.id('ana'));
select prueba.entrar('beto');
select is((select count(*) from reporte_contacto), 0::bigint, 'nadie ve los reportes de otra persona');
select is(prueba.intentar($$ insert into reporte_contacto (id, contacto_id, usuario_id) values (gen_random_uuid(), 'y', prueba.id('ana')) $$), '42501',
  'nadie reporta a nombre de otra persona');
select is((select count(*) from contenido where id = 'x') + (select count(*) from contacto_directorio where id = 'x'), 0::bigint, 'los borradores no se ven');
select is(prueba.intentar($$ update medicamento set nombre_generico = 'X' $$), '42501', 'los catálogos no se cambian desde la app');

-- Una cuenta, un perfil. Fechas posibles.
select prueba.entrar('ana');
select is(prueba.intentar($$ insert into paciente (id, usuario_id, nombre_preferido) values (gen_random_uuid(), prueba.id('ana'), 'Ana') $$), '23505', 'una cuenta tiene un solo perfil');
select is(prueba.intentar($$ insert into cita (id, paciente_id, especialidad_codigo, fecha_hora) values (gen_random_uuid(), prueba.id('pac-ana'), 'neurologia', '2026-13-01T10:00') $$), '23514', 'no hay mes 13');
select is(prueba.intentar($$ update horario_toma set hora = '24:00' $$), '23514', 'no hay hora 24');

-- Disparadores: están, activos y con las columnas exactas.
select prueba.servidor();
select set_eq(
  $$ select c.relname::text, substring(pg_get_triggerdef(g.oid) from 'solo_columnas\((.*)\)') from pg_trigger g join pg_class c on c.oid = g.tgrelid
      where g.tgname = 't2_solo_columnas' and g.tgenabled = 'O' $$,
  $$ values ('dosis_programada', '''eliminado_en'''), ('registro_toma', '''eliminado_en'''), ('cita', '''eliminado_en'''),
            ('registro_estado', '''eliminado_en'''), ('aplicacion', '''eliminado_en'''),
            ('usuario', '''nombre'', ''correo'', ''telefono'''),
            ('paciente', '''nombre_preferido'', ''anio_nacimiento'', ''sexo'', ''estado_codigo'', ''anio_diagnostico'''),
            ('prescripcion', '''dosis_cantidad'', ''unidad_codigo'', ''indicaciones'', ''fecha_fin'', ''eliminado_en'''),
            ('horario_toma', '''hora'', ''dias_semana'', ''eliminado_en'''),
            ('vinculo_acompanante', '''estado_vinculo'', ''revocado_en'', ''avisar_off'', ''parentesco_codigo'''),
            ('aviso_acompanante', '''visto_en'', ''eliminado_en'''),
            ('reporte_contacto', '''eliminado_en'''), ('nota_consulta', '''eliminado_en''') $$, 'qué se puede cambiar en cada tabla');
select set_eq($$ select c.relname::text from pg_trigger g join pg_class c on c.oid = g.tgrelid where g.tgname = 't5_bitacora' and g.tgenabled = 'O' $$,
  array['prescripcion', 'horario_toma', 'dosis_programada', 'registro_toma', 'cita', 'registro_estado', 'aviso_acompanante', 'aplicacion', 'respuesta', 'vinculo_acompanante', 'medicamento', 'nota_consulta'],
  'la bitácora vigila las 12 tablas');

select * from finish();
rollback;
