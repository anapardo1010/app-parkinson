begin;
create extension if not exists pgtap with schema extensions;
set local search_path = public, extensions;
select plan(6);

select is_empty($$ select 1 from usuario union all select 1 from paciente union all select 1 from vinculo_acompanante
  union all select 1 from contacto_directorio where nombre like '[%' $$, 'la nube nace sin personas ni contactos ficticios');
select is((select count(*) from estado), 32::bigint, 'están las 32 entidades');
select set_eq('select id from instrumento where activo and provisional', array['animo-diario-v1', 'sintomas-semanal-v1', 'perfil-inicial-v1', 'gds-15-v1', 'pas-v1'],
  'están los cuestionarios vigentes, marcados como provisionales');
select is_empty($$ select 1 from pregunta p where tipo_respuesta_codigo = 'opcion' and not exists (select 1 from opcion_respuesta o where o.pregunta_id = p.id) $$,
  'toda pregunta de opción tiene opciones');
select set_eq($$ select id from contenido where estado_publicacion = 'publicado' and tipo_contenido_codigo <> 'fuente' $$, array['calma-1', 'calma-3', 'calma-7', 'calma-8', 'calma-9'], 'está el contenido de calma');
select set_eq('select tipo_consentimiento_codigo from documento_legal', array['aviso_privacidad', 'investigacion'], 'hay un documento por tipo de consentimiento');

select * from finish();
rollback;
