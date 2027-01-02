-- Spec 006 · Notas para el médico: las dudas que la persona quiere preguntar en su consulta.
-- La cita es un registro clínico (solo cambia eliminado_en), así que las notas van aparte y solo se agregan:
-- cada vez que se guardan se agrega una fila, y la app muestra la más reciente.

-- Una nota apunta a una cita del mismo paciente.
alter table public.cita add constraint cita_id_paciente unique (id, paciente_id);

create table public.nota_consulta (
  id             uuid primary key,
  paciente_id    uuid not null references public.paciente (id),
  cita_id        uuid,
  texto          text not null check (char_length(texto) <= 2000),
  registrado_por uuid references public.usuario (id),
  creado_en      timestamptz not null default now(),
  actualizado_en timestamptz not null default now(),
  eliminado_en   timestamptz,
  foreign key (cita_id, paciente_id) references public.cita (id, paciente_id)
);
comment on table public.nota_consulta is
  'Notas para el médico (spec 006). Solo se agregan: la vigente es la más reciente de cada cita. cita_id nula: no había próxima cita.';
comment on column public.nota_consulta.texto is
  'Texto libre con datos de salud y quizá nombres: no se exporta (spec 007) y se vacía al anonimizar (spec 021). Vacío: la persona borró sus notas.';

-- La sincronización baja por paciente lo que cambió.
create index ix_nota_consulta_cambios on public.nota_consulta (paciente_id, actualizado_en);

-- Mismos disparadores que la cita: autoría de la base, solo se deshace, bitácora y marcas de tiempo.
create trigger t1_autoria before insert on public.nota_consulta for each row execute function interno.autoria();
create trigger t2_solo_columnas before update on public.nota_consulta for each row execute function interno.solo_columnas('eliminado_en');
create trigger t5_bitacora after insert or update on public.nota_consulta for each row execute function interno.anotar_bitacora();
create trigger t9_marcas_de_tiempo before insert or update on public.nota_consulta for each row execute function interno.marcas_de_tiempo();

alter table public.nota_consulta enable row level security;
grant select, insert, update on public.nota_consulta to authenticated;
create policy ver on public.nota_consulta for select to authenticated using (public.puede_ver(paciente_id));
create policy registrar on public.nota_consulta for insert to authenticated with check (public.puede_registrar(paciente_id));
create policy cambiar on public.nota_consulta for update to authenticated
  using (public.puede_registrar(paciente_id)) with check (public.puede_registrar(paciente_id));
