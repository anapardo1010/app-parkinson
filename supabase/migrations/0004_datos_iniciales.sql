-- Spec 005a · Datos iniciales: catálogos, cuestionarios vigentes y contenido de calma.
-- Generados desde la semilla de la app (src/data/semilla y src/config/cuestionarios), con los mismos ids.
-- Aquí no hay personas ni contactos ficticios: esos solo existen en las pruebas y en la demo.

insert into public.parentesco (codigo, etiqueta, orden) values
  ('hijo', 'Hijo', 0),
  ('hija', 'Hija', 1),
  ('pareja', 'Pareja', 2),
  ('hermano_a', 'Hermano o hermana', 3),
  ('otro_familiar', 'Otro familiar', 4),
  ('cuidador', 'Persona cuidadora', 5),
  ('amistad', 'Amistad', 6);

insert into public.permiso (codigo, etiqueta, orden) values
  ('ver_registrar', 'Ver y registrar', 0),
  ('solo_ver', 'Solo ver', 1);

insert into public.estado_toma (codigo, etiqueta, orden) values
  ('tomada', 'Tomada a tiempo', 0),
  ('tarde', 'Tomada tarde', 1),
  ('no_tomada', 'No tomada', 2);

insert into public.motivo_omision (codigo, etiqueta, orden) values
  ('olvido', 'La olvidé', 0),
  ('efectos', 'Efectos secundarios', 1),
  ('se_acabo', 'Se me acabó', 2),
  ('otro', 'Otro motivo', 3);

insert into public.unidad_dosis (codigo, etiqueta, orden) values
  ('tableta', 'tableta', 0),
  ('mg', 'mg', 1),
  ('ml', 'ml', 2),
  ('gotas', 'gotas', 3);

insert into public.especialidad (codigo, etiqueta, orden) values
  ('neurologia', 'Neurología', 0),
  ('psicologia', 'Psicología', 1),
  ('psiquiatria', 'Psiquiatría', 2),
  ('rehabilitacion', 'Rehabilitación', 3),
  ('medicina_general', 'Medicina general', 4);

insert into public.tipo_consentimiento (codigo, etiqueta, orden) values
  ('aviso_privacidad', 'Aviso de privacidad', 0),
  ('investigacion', 'Participación en investigación', 1);

insert into public.tipo_contenido (codigo, etiqueta, orden) values
  ('video', 'Video', 0),
  ('articulo', 'Artículo', 1),
  ('novedad', 'Novedad', 2),
  ('respiracion', 'Respiración', 10),
  ('meditacion', 'Meditación', 11),
  ('musica', 'Música', 12),
  ('podcast', 'Podcast', 13),
  ('pelicula', 'Película', 14),
  ('libro', 'Libro', 15),
  ('juego', 'Juego', 16);

insert into public.categoria_directorio (codigo, etiqueta, orden) values
  ('hospital', 'Hospitales', 0),
  ('salud_mental', 'Salud mental', 1),
  ('estancia', 'Estancias', 2),
  ('asociacion', 'Asociaciones', 3);

insert into public.estado (codigo, etiqueta, orden) values
  ('AGS', 'Aguascalientes', 0),
  ('BC', 'Baja California', 1),
  ('BCS', 'Baja California Sur', 2),
  ('CAMP', 'Campeche', 3),
  ('CHIS', 'Chiapas', 4),
  ('CHIH', 'Chihuahua', 5),
  ('CDMX', 'Ciudad de México', 6),
  ('COAH', 'Coahuila', 7),
  ('COL', 'Colima', 8),
  ('DGO', 'Durango', 9),
  ('MEX', 'Estado de México', 10),
  ('GTO', 'Guanajuato', 11),
  ('GRO', 'Guerrero', 12),
  ('HGO', 'Hidalgo', 13),
  ('JAL', 'Jalisco', 14),
  ('MICH', 'Michoacán', 15),
  ('MOR', 'Morelos', 16),
  ('NAY', 'Nayarit', 17),
  ('NL', 'Nuevo León', 18),
  ('OAX', 'Oaxaca', 19),
  ('PUE', 'Puebla', 20),
  ('QRO', 'Querétaro', 21),
  ('QROO', 'Quintana Roo', 22),
  ('SLP', 'San Luis Potosí', 23),
  ('SIN', 'Sinaloa', 24),
  ('SON', 'Sonora', 25),
  ('TAB', 'Tabasco', 26),
  ('TAMS', 'Tamaulipas', 27),
  ('TLAX', 'Tlaxcala', 28),
  ('VER', 'Veracruz', 29),
  ('YUC', 'Yucatán', 30),
  ('ZAC', 'Zacatecas', 31);

insert into public.tipo_instrumento (codigo, etiqueta, orden) values
  ('animo', 'Estado de ánimo', 0),
  ('sintomas', 'Síntomas', 1),
  ('perfil', 'Perfil', 2),
  ('calidad_vida', 'Calidad de vida', 3);

insert into public.tipo_respuesta (codigo, etiqueta, orden) values
  ('escala', 'Escala', 0),
  ('opcion', 'Opción', 1),
  ('numero', 'Número', 2),
  ('texto', 'Texto', 3);

insert into public.estado_motor (codigo, etiqueta, orden) values
  ('off', 'En off', 0),
  ('on', 'En on', 1);

-- Documentos legales. Provisionales: el texto lo define el spec 013 y lo revisa un abogado.
insert into public.documento_legal (id, tipo_consentimiento_codigo, version, vigente_desde, resumen) values
  ('doc-aviso-v1', 'aviso_privacidad', '1', '2026-12-30', '[Texto del aviso de privacidad pendiente del asesor legal]'),
  ('doc-investigacion-v1', 'investigacion', '1', '2026-12-30', '[Texto del consentimiento de investigación pendiente del comité de ética]');

-- Medicamentos. Provisional: lista de ejemplo, la confirma el neurólogo.
insert into public.medicamento (id, nombre_generico, presentacion) values
  ('med-levodopa', 'Levodopa / Carbidopa', '100/25 mg'),
  ('med-pramipexol', 'Pramipexol', '0.25 mg'),
  ('med-rasagilina', 'Rasagilina', '1 mg'),
  ('med-amantadina', 'Amantadina', '100 mg'),
  ('med-ropinirol', 'Ropinirol', '1 mg'),
  ('med-entacapona', 'Entacapona', '200 mg');

-- Cuestionarios vigentes (src/config/cuestionarios). Provisionales hasta que los definan los especialistas.
insert into public.instrumento (id, codigo, nombre, version, tipo_instrumento_codigo, frecuencia, quien_responde, provisional) values
  ('animo-diario-v1', 'animo-diario', '¿Cómo se siente hoy?', 1, 'animo', 'diaria', 'paciente_o_acompanante', true),
  ('sintomas-semanal-v1', 'sintomas-semanal', 'Sus síntomas esta semana', 1, 'sintomas', 'semanal', 'paciente_o_acompanante', true),
  ('perfil-inicial-v1', 'perfil-inicial', 'Conocerle mejor', 1, 'perfil', 'una_vez', 'paciente_o_acompanante', true);

insert into public.pregunta (id, instrumento_id, orden, texto, tipo_respuesta_codigo, minimo, maximo, etiqueta_minimo, etiqueta_maximo) values
  ('animo-diario-v1-p1', 'animo-diario-v1', 1, '¿Cómo se siente hoy?', 'escala', 1, 5, 'Mal', 'Muy bien'),
  ('sintomas-semanal-v1-p1', 'sintomas-semanal-v1', 1, 'Temblor', 'escala', 0, 4, 'Nada', 'Mucho'),
  ('sintomas-semanal-v1-p2', 'sintomas-semanal-v1', 2, 'Rigidez', 'escala', 0, 4, 'Nada', 'Mucho'),
  ('sintomas-semanal-v1-p3', 'sintomas-semanal-v1', 3, 'Lentitud al moverse', 'escala', 0, 4, 'Nada', 'Mucho'),
  ('sintomas-semanal-v1-p4', 'sintomas-semanal-v1', 4, 'Problemas de equilibrio', 'escala', 0, 4, 'Nada', 'Mucho'),
  ('sintomas-semanal-v1-p5', 'sintomas-semanal-v1', 5, '¿Tuvo alguna caída esta semana?', 'opcion', null, null, null, null),
  ('perfil-inicial-v1-p1', 'perfil-inicial-v1', 1, '¿Hace cuánto tiempo recibió el diagnóstico?', 'opcion', null, null, null, null),
  ('perfil-inicial-v1-p2', 'perfil-inicial-v1', 2, '¿Quién le ayuda con su tratamiento?', 'opcion', null, null, null, null),
  ('perfil-inicial-v1-p3', 'perfil-inicial-v1', 3, '¿Cuántas veces al día toma medicamento para el Parkinson?', 'opcion', null, null, null, null);

insert into public.opcion_respuesta (id, pregunta_id, orden, etiqueta, valor) values
  ('sintomas-semanal-v1-p5-o1', 'sintomas-semanal-v1-p5', 1, 'No', 0),
  ('sintomas-semanal-v1-p5-o2', 'sintomas-semanal-v1-p5', 2, 'Sí, una', 1),
  ('sintomas-semanal-v1-p5-o3', 'sintomas-semanal-v1-p5', 3, 'Sí, más de una', 2),
  ('perfil-inicial-v1-p1-o1', 'perfil-inicial-v1-p1', 1, 'Menos de 1 año', 0),
  ('perfil-inicial-v1-p1-o2', 'perfil-inicial-v1-p1', 2, 'De 1 a 5 años', 1),
  ('perfil-inicial-v1-p1-o3', 'perfil-inicial-v1-p1', 3, 'Más de 5 años', 2),
  ('perfil-inicial-v1-p1-o4', 'perfil-inicial-v1-p1', 4, 'Prefiero no decir', null),
  ('perfil-inicial-v1-p2-o1', 'perfil-inicial-v1-p2', 1, 'Lo llevo yo', 0),
  ('perfil-inicial-v1-p2-o2', 'perfil-inicial-v1-p2', 2, 'Un familiar', 1),
  ('perfil-inicial-v1-p2-o3', 'perfil-inicial-v1-p2', 3, 'Una persona cuidadora', 2),
  ('perfil-inicial-v1-p3-o1', 'perfil-inicial-v1-p3', 1, '1 o 2', 1),
  ('perfil-inicial-v1-p3-o2', 'perfil-inicial-v1-p3', 2, '3 o 4', 3),
  ('perfil-inicial-v1-p3-o3', 'perfil-inicial-v1-p3', 3, '5 o más', 5);

-- Contenido de calma. Provisional: lo revisa el equipo.
insert into public.contenido (id, tipo_contenido_codigo, titulo, resumen, enlace, duracion_min, estado_publicacion, revisado_por, publicado_en) values
  ('calma-1', 'respiracion', 'Respiración guiada', 'Siga el círculo con música suave de fondo.', 'app:/calma/respiracion', 3, 'publicado', '[Especialista]', '2026-12-30'),
  ('calma-3', 'musica', 'Sonidos tranquilos', 'Lluvia, olas o música suave, con una imagen que se mueve despacio.', 'app:/calma/sonidos', null, 'publicado', '[Especialista]', '2026-12-30'),
  ('calma-7', 'juego', 'Memoria', 'Encuentre las parejas. Tres niveles, sin tiempo.', 'app:/calma/memoria', null, 'publicado', '[Especialista]', '2026-12-30'),
  ('calma-8', 'juego', 'Sudoku', 'Ponga los números sin repetir. Tableros pequeños, sin tiempo.', 'app:/calma/sudoku', null, 'publicado', '[Especialista]', '2026-12-30'),
  ('calma-9', 'juego', 'Ordena las letras', 'Toque las letras en orden para formar la palabra.', 'app:/calma/palabras', null, 'publicado', '[Especialista]', '2026-12-30');
