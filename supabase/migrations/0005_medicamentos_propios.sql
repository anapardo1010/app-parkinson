-- Spec 022 · Medicamentos y especialidades que escribe la persona, y catálogo ampliado.

-- ============ Medicamento: catálogo general o propio de un paciente ============

alter table public.medicamento
  add column paciente_id uuid references public.paciente (id),
  add column es_parkinson boolean not null default false,
  -- Lo propio lleva uuid: nadie puede ocupar desde la app un id de texto del catálogo.
  add constraint medicamento_propio_con_uuid
    check (paciente_id is null or id ~ '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$');
comment on column public.medicamento.paciente_id is
  'Nulo: catálogo general. Con valor: lo escribió ese paciente o quien le acompaña; nadie más lo ve.';
comment on column public.medicamento.nombre_generico is
  'En los propios es texto libre y puede llevar nombres: no se exporta (spec 007) y se vacía al anonimizar (spec 021).';
comment on column public.medicamento.es_parkinson is
  'Cuenta en el patrón del off. En los propios, lo que contestó la persona a "¿Es para el Parkinson?": verdadero solo con "Sí"; "No" y "No sé" quedan en falso.';

-- La sincronización baja por paciente lo que cambió.
create index ix_medicamento_cambios on public.medicamento (paciente_id, actualizado_en);

drop policy leer on public.medicamento;
create policy ver on public.medicamento for select to authenticated
  using (paciente_id is null or public.puede_ver(paciente_id));
create policy registrar on public.medicamento for insert to authenticated
  with check (paciente_id is not null and public.puede_registrar(paciente_id));
-- Sin update ni delete: lo escrito no se cambia; para corregirlo se agrega otro.
grant insert on public.medicamento to authenticated;

create trigger t5_bitacora after insert or update on public.medicamento for each row
  when (new.paciente_id is not null) execute function interno.anotar_bitacora();

-- La llave (padre_id, paciente_id) de las demás tablas no sirve aquí: el catálogo general no tiene paciente.
create function interno.cuidar_medicamento() returns trigger
language plpgsql set search_path = '' as $$
begin
  if not exists (select 1 from public.medicamento m
                  where m.id = new.medicamento_id and (m.paciente_id is null or m.paciente_id = new.paciente_id)) then
    raise exception 'El medicamento no está en el catálogo ni es de este paciente.' using errcode = '23503';
  end if;
  return new;
end $$;
create trigger t3_cuidar_medicamento before insert or update of medicamento_id, paciente_id on public.prescripcion
  for each row execute function interno.cuidar_medicamento();

-- ============ Cita: especialidad de la lista o escrita ============

alter table public.cita
  add column especialidad_otra text,
  add constraint cita_una_especialidad check (num_nonnulls(especialidad_codigo, especialidad_otra) = 1);
comment on column public.cita.especialidad_otra is
  'Texto libre, puede llevar nombres: no se exporta (spec 007) y se vacía con '''' al anonimizar (spec 021).';

-- ============ Catálogo (PROVISIONAL: falta la revisión de un especialista) ============
-- Mismos datos y fuentes que src/data/semilla/medicamentos.ts.

insert into public.unidad_dosis (codigo, etiqueta, orden) values ('parche', 'parche', 4);

insert into public.medicamento (id, nombre_generico, nombre_comercial, presentacion, es_parkinson) values
  ('med-levodopa', 'Levodopa / Carbidopa', null, '100/25 mg', true),
  ('med-levodopa-carbidopa-250-25', 'Levodopa / Carbidopa', 'Sinemet', '250/25 mg', true),
  ('med-levodopa-carbidopa-lp-200-50', 'Levodopa / Carbidopa', null, '200/50 mg, liberación prolongada', true),
  ('med-levodopa-benserazida-100-25', 'Levodopa / Benserazida', 'Madopar', '100/25 mg', true),
  ('med-levodopa-carbidopa-entacapona-50', 'Levodopa / Carbidopa / Entacapona', 'Stalevo', '50/12.5/200 mg', true),
  ('med-levodopa-carbidopa-entacapona-75', 'Levodopa / Carbidopa / Entacapona', 'Stalevo', '75/18.75/200 mg', true),
  ('med-levodopa-carbidopa-entacapona-100', 'Levodopa / Carbidopa / Entacapona', 'Stalevo', '100/25/200 mg', true),
  ('med-levodopa-carbidopa-entacapona-125', 'Levodopa / Carbidopa / Entacapona', 'Stalevo', '125/31.25/200 mg', true),
  ('med-levodopa-carbidopa-entacapona-150', 'Levodopa / Carbidopa / Entacapona', 'Stalevo', '150/37.5/200 mg', true),
  ('med-levodopa-carbidopa-entacapona-200', 'Levodopa / Carbidopa / Entacapona', 'Stalevo', '200/50/200 mg', true),
  ('med-entacapona', 'Entacapona', 'Comtan', '200 mg', true),
  ('med-pramipexol-0-125', 'Pramipexol', 'Sifrol', '0.125 mg', true),
  ('med-pramipexol', 'Pramipexol', 'Sifrol', '0.25 mg', true),
  ('med-pramipexol-0-5', 'Pramipexol', 'Sifrol', '0.5 mg', true),
  ('med-pramipexol-1', 'Pramipexol', 'Sifrol', '1 mg', true),
  ('med-pramipexol-lp-0-375', 'Pramipexol', 'Sifrol ER', '0.375 mg, liberación prolongada', true),
  ('med-pramipexol-lp-0-75', 'Pramipexol', 'Sifrol ER', '0.75 mg, liberación prolongada', true),
  ('med-pramipexol-lp-1-5', 'Pramipexol', 'Sifrol ER', '1.5 mg, liberación prolongada', true),
  ('med-pramipexol-lp-3', 'Pramipexol', 'Sifrol ER', '3 mg, liberación prolongada', true),
  ('med-pramipexol-lp-4-5', 'Pramipexol', 'Sifrol ER', '4.5 mg, liberación prolongada', true),
  ('med-ropinirol-0-5', 'Ropinirol', 'Requip', '0.5 mg', true),
  ('med-ropinirol', 'Ropinirol', null, '1 mg', true),
  ('med-ropinirol-5', 'Ropinirol', 'Requip', '5 mg', true),
  ('med-rotigotina-2', 'Rotigotina', 'Nubrenza', 'Parche de 2 mg en 24 horas', true),
  ('med-rotigotina-4', 'Rotigotina', 'Nubrenza', 'Parche de 4 mg en 24 horas', true),
  ('med-rotigotina-6', 'Rotigotina', 'Nubrenza', 'Parche de 6 mg en 24 horas', true),
  ('med-rotigotina-8', 'Rotigotina', 'Nubrenza', 'Parche de 8 mg en 24 horas', true),
  ('med-rasagilina', 'Rasagilina', 'Azilect', '1 mg', true),
  ('med-selegilina-5', 'Selegilina', 'Niar', '5 mg', true),
  ('med-safinamida-50', 'Safinamida', 'Xadago', '50 mg', true),
  ('med-safinamida-100', 'Safinamida', 'Xadago', '100 mg', true),
  ('med-amantadina', 'Amantadina', 'PK-Merz', '100 mg', true),
  ('med-biperideno-2', 'Biperideno', 'Akineton', '2 mg', true),
  ('med-biperideno-lp-4', 'Biperideno', 'Akineton Retard', '4 mg, liberación prolongada', true),
  ('med-trihexifenidilo-5', 'Trihexifenidilo', 'Hipokinon', '5 mg', true)
on conflict (id) do update set
  nombre_generico = excluded.nombre_generico, nombre_comercial = excluded.nombre_comercial,
  presentacion = excluded.presentacion, es_parkinson = excluded.es_parkinson;
