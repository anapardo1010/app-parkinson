/** Índices de la versión 1. Parte de ESQUEMA_V1; no editar una versión ya integrada a main. */
export const SQL_INDICES = `-- ============ Índices ============

CREATE INDEX IF NOT EXISTS ix_dosis_paciente_fecha ON dosis_programada (paciente_id, fecha_hora_programada);
CREATE INDEX IF NOT EXISTS ix_registro_dosis ON registro_toma (dosis_programada_id, creado_en);
CREATE INDEX IF NOT EXISTS ix_aplicacion_paciente ON aplicacion (paciente_id, instrumento_id, completado_en);
CREATE INDEX IF NOT EXISTS ix_vinculo_usuario ON vinculo_acompanante (usuario_id, estado_vinculo);`;
