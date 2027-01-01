-- Spec 020 · Aprende: el podcast como fuente de contenido.
-- Misma fuente que src/data/semilla/aprende.ts (lo compara tests/aprende.test.ts).
-- El id del canal va en `enlace`: con él la app lee los episodios. Para retirar una fuente se usa eliminado_en, no despublicar.
-- Desde este spec, `contenido` baja a los celulares: un enlace app:/… nuevo solo sirve en las versiones que ya tengan esa pantalla.

insert into public.tipo_contenido (codigo, etiqueta, orden) values ('fuente', 'Fuente', 3);

insert into public.contenido (id, tipo_contenido_codigo, titulo, resumen, enlace, estado_publicacion, publicado_en) values
  ('fuente-resignificando', 'fuente', 'Resignificando el Parkinson MX',
   'Podcast con conversaciones sobre el Parkinson: ciencia, familia, música y vida diaria.',
   'https://www.youtube.com/channel/UCHXudmvU6djvgN0ZvgCqgHg', 'publicado', '2026-12-31');
