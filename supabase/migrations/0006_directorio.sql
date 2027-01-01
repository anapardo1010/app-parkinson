-- Spec 014 · Directorio de apoyo de Puebla.
-- Mismos contactos que src/data/semilla/directorio.ts (lo compara tests/directorio.test.ts). Fuentes: specs/014-directorio/fuentes.md.

alter table public.contacto_directorio add column direccion text;

insert into public.categoria_directorio (codigo, etiqueta, orden) values ('rehabilitacion', 'Rehabilitación', 4);

-- Un reporte puede ser sobre un contacto o sobre un estado que todavía no tiene contactos.
alter table public.reporte_contacto alter column contacto_id drop not null;
alter table public.reporte_contacto add column estado_codigo text references public.estado (codigo);
alter table public.reporte_contacto add constraint reporte_contacto_sobre_que check (contacto_id is not null or estado_codigo is not null);

-- Quien reportó puede deshacerlo (constitución §2). No se borra ni se cambia nada más: solo eliminado_en.
create trigger t2_solo_columnas before update on public.reporte_contacto for each row
  execute function interno.solo_columnas('eliminado_en');
grant update on public.reporte_contacto to authenticated;
create policy deshacer_propio on public.reporte_contacto for update to authenticated
  using (usuario_id = (select auth.uid()) and not interno.cuenta_bloqueada(usuario_id))
  with check (usuario_id = (select auth.uid()) and not interno.cuenta_bloqueada(usuario_id));

-- verificado_en queda vacío: nadie ha llamado todavía (specs/014-directorio/verificar.md).
-- Solo se publican los 5 que dio el equipo; la app no recibe los demás.
insert into public.contacto_directorio
  (id, categoria_codigo, estado_publicacion, estado_codigo, nombre, descripcion, telefono, horario, direccion, sitio_web) values
  ('dir-pue-casa-abue', 'estancia', 'publicado', 'PUE', 'Casa del Abue',
   'Centro del DIF para personas mayores: consultas médicas, actividad física, talleres y comedor. El DIF también publica el teléfono 222 242 3145.',
   '222 242 2515', 'Lunes a viernes, 8:00 a 16:00', 'Calle 11 Norte 1810, Col. El Tamborcito, Puebla',
   'https://difestatal.puebla.gob.mx/casas-de-asistencia/casa-del-abue'),
  ('dir-pue-angeles', 'hospital', 'publicado', 'PUE', 'Hospital Ángeles Puebla',
   'Hospital privado. Tiene neurología.',
   '222 303 6600', 'Hospital: todos los días, las 24 horas. Consulta de neurología: pregunte antes de ir.', 'Av. Kepler 2143, Reserva Territorial Atlixcáyotl, 72190 Puebla',
   'https://hospitalangeles.com/puebla'),
  ('dir-pue-hospital-puebla', 'hospital', 'publicado', 'PUE', 'Hospital Puebla',
   'Hospital privado.',
   '222 594 0600', null, 'Privada de las Ramblas 4, Desarrollo Atlixcáyotl, 72197 Puebla',
   'https://www.hospitalpuebla.com.mx/'),
  ('dir-pue-christus-upaep', 'hospital', 'publicado', 'PUE', 'CHRISTUS MUGUERZA Hospital UPAEP',
   'Hospital privado.',
   '222 229 8100', null, 'Av. 5 Poniente 715, Centro, 72000 Puebla',
   'https://christusmuguerza.com.mx/hospital-upaep/'),
  ('dir-pue-clinica-upaep', 'hospital', 'publicado', 'PUE', 'Clínica Médica UPAEP',
   'Clínica universitaria abierta al público. Tiene neurología y geriatría, con cita.',
   '222 309 9435, ext. 7794', null, null,
   'https://upaep.mx/csi/clinica-medica'),
  ('dir-pue-casa-abue-sur', 'estancia', 'revisado', 'PUE', 'Casa del Abue Sur',
   'Centro del DIF para personas mayores: actividad física, talleres y comedor.',
   '222 622 8971', 'Lunes a viernes, 8:00 a 16:00', '103 Poniente 1559, Col. Torres Mayorazgo, 72480 Puebla',
   'https://difestatal.puebla.gob.mx/casas-de-asistencia/casa-del-abue-sur'),
  ('dir-pue-cree', 'rehabilitacion', 'revisado', 'PUE', 'Centro de Rehabilitación y Educación Especial (CREE)',
   'Centro del DIF. Terapia física, ocupacional y de lenguaje. El costo depende de un estudio socioeconómico.',
   '222 216 0021', '8:00 a 16:00', 'Carretera a La Calera s/n, Col. Lomas de San Miguel, 72573 Puebla',
   'https://difestatal.puebla.gob.mx/centro-de-atencion/cree'),
  ('dir-pue-fisioterapia-upaep', 'rehabilitacion', 'revisado', 'PUE', 'Clínica de Fisioterapia UPAEP',
   'Clínica universitaria. Tiene fisioterapia neurológica y geriátrica.',
   '222 309 9435, opción 1', null, null,
   'https://upaep.mx/csi/fisioterapia'),
  ('dir-pue-psicologia-upaep', 'salud_mental', 'revisado', 'PUE', 'Clínica de Psicología UPAEP',
   'Clínica universitaria. Orientación psicológica para adultos y estimulación cognitiva para adultos mayores.',
   '222 309 9435, opción 4', null, null,
   'https://upaep.mx/csi/desarrollo-psicologico'),
  ('dir-pue-psiquiatrico-serrano', 'salud_mental', 'revisado', 'PUE', 'Hospital Psiquiátrico Dr. Rafael Serrano',
   'Hospital público de la Secretaría de Salud de Puebla. Psiquiatría y urgencias.',
   '222 216 1399', 'Todos los días, las 24 horas', 'Km 7.5 Carretera a Valsequillo, 72960 Puebla',
   'https://ss.puebla.gob.mx/directorio-hospitales-y-c-de-salud'),
  ('dir-pue-hg-sur', 'hospital', 'revisado', 'PUE', 'Hospital General Dr. Eduardo Vázquez N.',
   'Hospital público de la Secretaría de Salud de Puebla. Medicina interna y urgencias.',
   '222 623 1000', null, 'Antiguo Camino a Guadalupe Hidalgo 11430, 72490 Puebla',
   'https://ss.puebla.gob.mx/directorio-hospitales-y-c-de-salud'),
  ('dir-pue-hg-norte', 'hospital', 'revisado', 'PUE', 'Hospital General de la Zona Norte',
   'Hospital público de la Secretaría de Salud de Puebla. Medicina interna, psiquiatría y urgencias.',
   '222 367 9284', null, '88 Poniente y 9 Norte s/n, Unidad Habitacional San Pedro, 72430 Puebla',
   'https://ss.puebla.gob.mx/directorio-hospitales-y-c-de-salud'),
  ('dir-pue-universitario-buap', 'hospital', 'revisado', 'PUE', 'Hospital Universitario de Puebla (BUAP)',
   'Hospital de la universidad pública del estado. Consulta externa.',
   '222 229 5500, ext. 6000', null, '25 Poniente 1301, Col. Volcanes, 72410 Puebla',
   'https://www.buap.mx/content/hospital-universitario'),
  ('dir-pue-imss-especialidades', 'hospital', 'revisado', 'PUE', 'IMSS, Hospital de Especialidades de Puebla',
   'Hospital público para derechohabientes del IMSS.',
   null, null, 'Calle 2 Norte 2004, Centro, 72000 Puebla',
   'https://www.imss.gob.mx/directorio'),
  ('dir-pue-issste-regional', 'hospital', 'revisado', 'PUE', 'ISSSTE, Hospital Regional Puebla',
   'Hospital público para derechohabientes del ISSSTE.',
   '222 245 6950', null, 'Av. 14 Sur 4336, Jardines de San Manuel, 72570 Puebla',
   null);
