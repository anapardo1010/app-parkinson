import { comunes } from './comunes';

/** Bitácora de accesos y exportaciones para investigación. Parte de ESQUEMA_V1; no editar una versión ya integrada a main. */
export const SQL_AUDITORIA = `-- ============ Auditoría e investigación ============

CREATE TABLE IF NOT EXISTS bitacora_acceso (
  id          TEXT PRIMARY KEY,
  usuario_id  TEXT REFERENCES usuario(id),
  paciente_id TEXT REFERENCES paciente(id),
  accion      TEXT NOT NULL,
  tabla       TEXT NOT NULL,
  registro_id TEXT,
  ocurrido_en TEXT NOT NULL,${comunes}
);

CREATE TABLE IF NOT EXISTS exportacion_investigacion (
  id            TEXT PRIMARY KEY,
  fecha         TEXT NOT NULL,
  version       TEXT NOT NULL,
  participantes INTEGER NOT NULL,
  aprobado_por  TEXT,${comunes}
);`;
