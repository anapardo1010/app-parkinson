import { comunes } from './comunes';

/** Contenido de divulgación y directorio de contactos. Parte de ESQUEMA_V1; no editar una versión ya integrada a main. */
export const SQL_CONTENIDO = `-- ============ Contenido y directorio ============

CREATE TABLE IF NOT EXISTS contenido (
  id                    TEXT PRIMARY KEY,
  tipo_contenido_codigo TEXT NOT NULL REFERENCES tipo_contenido(codigo),
  titulo                TEXT NOT NULL,
  resumen               TEXT,
  enlace                TEXT,
  fuente                TEXT,
  anio                  INTEGER,
  duracion_min          INTEGER,
  estado_publicacion    TEXT NOT NULL CHECK (estado_publicacion IN ('borrador', 'revisado', 'publicado')),
  revisado_por          TEXT,
  publicado_en          TEXT,${comunes}
);

CREATE TABLE IF NOT EXISTS contacto_directorio (
  id                 TEXT PRIMARY KEY,
  categoria_codigo   TEXT NOT NULL REFERENCES categoria_directorio(codigo),
  nombre             TEXT NOT NULL,
  descripcion        TEXT,
  telefono           TEXT,
  horario            TEXT,
  estado_codigo      TEXT REFERENCES estado(codigo),
  sitio_web          TEXT,
  verificado_en      TEXT,
  estado_publicacion TEXT NOT NULL CHECK (estado_publicacion IN ('borrador', 'revisado', 'publicado')),${comunes}
);

CREATE TABLE IF NOT EXISTS reporte_contacto (
  id          TEXT PRIMARY KEY,
  contacto_id TEXT NOT NULL REFERENCES contacto_directorio(id),
  usuario_id  TEXT REFERENCES usuario(id),
  comentario  TEXT,${comunes}
);`;
