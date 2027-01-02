import { calcularPatron, CambioEstado, EstadoMotor, PatronOff } from '@/features/off/patron';
import { fuenteDeRegistro } from '@/features/permisos/permisos';
import { aFecha, fechaISO, sumarDias } from '@/lib/fechas';
import { nuevoId } from '@/lib/id';
import type { Db } from '../db/tipos';
import { cambiarFila, registrarFila } from './cola';
import { bitacora, exigir } from './permisos';
import { localAhora } from './utilidades';

/* ============ Estado off (spec 009) ============ */

export type CambioEstadoDetalle = CambioEstado & { registradoPor: string; fuente: 'paciente' | 'observado' };

/** Personas a las que se avisaría si este usuario registra un off ahora (nunca a sí mismo). */
export async function destinatariosAviso(db: Db, usuarioId: string, pacienteId: string) {
  await exigir(db, usuarioId, pacienteId, 'ver');
  return db.todos<{ usuarioId: string; nombre: string }>(
    `SELECT v.usuario_id AS usuarioId, u.nombre FROM vinculo_acompanante v JOIN usuario u ON u.id = v.usuario_id
      WHERE v.paciente_id = ? AND v.estado_vinculo = 'activo' AND v.avisar_off = 1 AND v.eliminado_en IS NULL AND v.usuario_id <> ?
      ORDER BY u.nombre`,
    [pacienteId, usuarioId],
  );
}

/**
 * Registra que el paciente entra en off o vuelve a estar en on. Siempre agrega una fila nueva.
 * Un off crea un aviso para cada acompañante elegido: viaja con la sincronización y se muestra en su celular al abrir
 * la app. La notificación push es del spec 015.
 */
export async function registrarEstado(db: Db, usuarioId: string, pacienteId: string, estado: EstadoMotor) {
  const paciente = await exigir(db, usuarioId, pacienteId, 'registrar');
  const id = nuevoId();
  const momento = localAhora();
  const destinos = estado === 'off' ? await destinatariosAviso(db, usuarioId, pacienteId) : [];
  await db.transaccion(async () => {
    await registrarFila(db, usuarioId, 'registro_estado', {
      id, paciente_id: pacienteId, estado_motor_codigo: estado, ocurrido_en: momento,
      registrado_por: usuarioId, // provisional: al subir lo calcula la base
      fuente: fuenteDeRegistro(usuarioId, paciente),
    });
    for (const d of destinos) {
      await registrarFila(db, usuarioId, 'aviso_acompanante', {
        id: nuevoId(), paciente_id: pacienteId, usuario_id: d.usuarioId, registro_estado_id: id, enviado_en: momento,
      });
    }
    await bitacora(db, usuarioId, pacienteId, 'crear', 'registro_estado', id);
  });
  return { id, ocurridoEn: momento, avisados: destinos.map((d) => d.nombre) };
}

/** Deshacer = marcar como eliminado el registro y sus avisos. Nunca se borra físicamente. */
export async function deshacerEstado(db: Db, usuarioId: string, registroId: string) {
  const fila = await db.primero<{ paciente_id: string }>(
    'SELECT paciente_id FROM registro_estado WHERE id = ? AND eliminado_en IS NULL',
    [registroId],
  );
  if (!fila) return;
  await exigir(db, usuarioId, fila.paciente_id, 'registrar');
  await db.transaccion(async () => {
    const eliminado_en = new Date();
    await cambiarFila(db, usuarioId, 'registro_estado', registroId, { eliminado_en });
    const avisos = await db.todos<{ id: string }>('SELECT id FROM aviso_acompanante WHERE registro_estado_id = ? AND eliminado_en IS NULL', [registroId]);
    for (const a of avisos) await cambiarFila(db, usuarioId, 'aviso_acompanante', a.id, { eliminado_en });
    await bitacora(db, usuarioId, fila.paciente_id, 'deshacer', 'registro_estado', registroId);
  });
}

const SQL_ESTADO = `
  SELECT r.id, r.estado_motor_codigo AS estado, r.ocurrido_en AS ocurridoEn, u.nombre AS registradoPor, r.fuente
    FROM registro_estado r JOIN usuario u ON u.id = r.registrado_por
   WHERE r.paciente_id = ? AND r.eliminado_en IS NULL`;

/** El off en curso, o null si el paciente no está en off. */
export async function estadoActual(db: Db, usuarioId: string, pacienteId: string): Promise<CambioEstadoDetalle | null> {
  await exigir(db, usuarioId, pacienteId, 'ver');
  const ultimo = await db.primero<CambioEstadoDetalle>(`${SQL_ESTADO} ORDER BY r.ocurrido_en DESC, r.rowid DESC LIMIT 1`, [pacienteId]);
  return ultimo?.estado === 'off' ? ultimo : null;
}

/** Nombres de quienes recibieron el aviso de un off. */
export async function avisadosDeRegistro(db: Db, usuarioId: string, registroId: string) {
  const fila = await db.primero<{ paciente_id: string }>('SELECT paciente_id FROM registro_estado WHERE id = ?', [registroId]);
  if (!fila) return [];
  await exigir(db, usuarioId, fila.paciente_id, 'ver');
  const filas = await db.todos<{ nombre: string }>(
    `SELECT u.nombre FROM aviso_acompanante a JOIN usuario u ON u.id = a.usuario_id
      WHERE a.registro_estado_id = ? AND a.eliminado_en IS NULL ORDER BY u.nombre`,
    [registroId],
  );
  return filas.map((f) => f.nombre);
}

/** Un off se compara solo con las tomas de medicamentos para el Parkinson: una aspirina no lo explica (spec 022). */
const DE_PARKINSON = `JOIN horario_toma h ON h.id = d.horario_toma_id
       JOIN prescripcion p ON p.id = h.prescripcion_id
       JOIN medicamento m ON m.id = p.medicamento_id AND m.es_parkinson = 1`;

/** Horas reales de las tomas registradas como tomadas (a tiempo o tarde), sin repetir. */
async function horasDeToma(db: Db, pacienteId: string, desde: string, hasta: string) {
  const filas = await db.todos<{ hora: string }>(
    `SELECT DISTINCT r.hora_real AS hora
       FROM dosis_programada d
       ${DE_PARKINSON}
       JOIN registro_toma r ON r.id = (
            SELECT r2.id FROM registro_toma r2
             WHERE r2.dosis_programada_id = d.id AND r2.eliminado_en IS NULL
             ORDER BY r2.creado_en DESC, r2.rowid DESC LIMIT 1)
      WHERE d.paciente_id = ? AND d.eliminado_en IS NULL AND r.estado_toma_codigo IN ('tomada', 'tarde')
        AND r.hora_real IS NOT NULL AND r.hora_real >= ? AND r.hora_real < ?
      ORDER BY r.hora_real`,
    [pacienteId, desde, hasta],
  );
  return filas.map((f) => f.hora);
}

export type ResumenOff = {
  offs: CambioEstadoDetalle[];
  patron: PatronOff | null;
  ultimaToma: string | null;
};

/** Off del periodo y su patrón respecto a la hora de las tomas. Para mostrarlo y llevarlo al neurólogo. */
export async function resumenOff(db: Db, usuarioId: string, pacienteId: string, desde: string, hasta: string): Promise<ResumenOff> {
  await exigir(db, usuarioId, pacienteId, 'ver');
  const offs = await db.todos<CambioEstadoDetalle>(
    `${SQL_ESTADO} AND r.estado_motor_codigo = 'off' AND r.ocurrido_en >= ? AND r.ocurrido_en < ? ORDER BY r.ocurrido_en`,
    [pacienteId, desde, hasta],
  );
  // Un día antes, para el off que llega poco después de medianoche.
  const tomas = await horasDeToma(db, pacienteId, fechaISO(sumarDias(aFecha(desde), -1)), hasta);
  const ultima = await db.primero<{ hora: string | null }>(
    `SELECT MAX(r.hora_real) AS hora FROM registro_toma r JOIN dosis_programada d ON d.id = r.dosis_programada_id
       ${DE_PARKINSON}
      WHERE r.paciente_id = ? AND r.eliminado_en IS NULL AND r.estado_toma_codigo IN ('tomada', 'tarde') AND r.hora_real <= ?`,
    [pacienteId, localAhora()],
  );
  return { offs, patron: calcularPatron(offs.map((o) => o.ocurridoEn), tomas), ultimaToma: ultima?.hora ?? null };
}

export type AvisoRecibido = {
  id: string;
  pacienteId: string;
  paciente: string;
  registroId: string;
  ocurridoEn: string;
  registradoPor: string;
  sigueEnOff: boolean;
  /** Teléfono que la persona escribió en Perfil (spec 015), para llamarle. */
  telefono: string | null;
  visto: boolean;
};

const SQL_AVISO = `
  SELECT a.id, a.paciente_id AS pacienteId, p.nombre_preferido AS paciente, r.id AS registroId,
         r.ocurrido_en AS ocurridoEn, u.nombre AS registradoPor, quien.telefono AS telefono,
         CASE WHEN a.visto_en IS NULL THEN 0 ELSE 1 END AS visto
    FROM aviso_acompanante a
    JOIN registro_estado r ON r.id = a.registro_estado_id
    JOIN paciente p ON p.id = a.paciente_id
    JOIN usuario u ON u.id = r.registrado_por
    LEFT JOIN usuario quien ON quien.id = p.usuario_id
   WHERE a.usuario_id = ? AND a.eliminado_en IS NULL AND r.eliminado_en IS NULL`;

type FilaAviso = Omit<AvisoRecibido, 'sigueEnOff' | 'visto'> & { visto: number };

/** Avisos de off que este usuario no ha visto, solo de pacientes que todavía acompaña. */
export async function avisosPendientes(db: Db, usuarioId: string): Promise<AvisoRecibido[]> {
  const filas = await db.todos<FilaAviso>(`${SQL_AVISO} AND a.visto_en IS NULL ORDER BY r.ocurrido_en DESC`, [usuarioId]);
  return conEstado(db, usuarioId, filas);
}

/** Un aviso que recibió este usuario, aunque ya lo haya visto (se abre desde la notificación, spec 015). */
export async function avisoRecibido(db: Db, usuarioId: string, avisoId: string): Promise<AvisoRecibido | null> {
  const fila = await db.primero<FilaAviso>(`${SQL_AVISO} AND a.id = ?`, [usuarioId, avisoId]);
  return fila ? ((await conEstado(db, usuarioId, [fila]))[0] ?? null) : null;
}

async function conEstado(db: Db, usuarioId: string, filas: FilaAviso[]): Promise<AvisoRecibido[]> {
  const avisos: AvisoRecibido[] = [];
  for (const { visto, ...f } of filas) {
    let actual: CambioEstadoDetalle | null;
    try {
      actual = await estadoActual(db, usuarioId, f.pacienteId);
    } catch {
      continue; // el vínculo se retiró: ya no puede ver nada de este paciente
    }
    avisos.push({ ...f, visto: visto === 1, sigueEnOff: actual?.id === f.registroId });
  }
  return avisos;
}

/** Avisos de este off que todavía no suben a la nube: el acompañante no los recibirá hasta que haya internet. */
export async function avisosSinSubir(db: Db, registroId: string): Promise<number> {
  const fila = await db.primero<{ n: number }>(
    `SELECT COUNT(*) AS n FROM cola_envio c JOIN aviso_acompanante a ON a.id = c.registro_id
      WHERE c.tabla = 'aviso_acompanante' AND c.operacion = 'insertar' AND c.enviado_en IS NULL AND c.fallido_en IS NULL
        AND a.registro_estado_id = ? AND a.eliminado_en IS NULL`,
    [registroId],
  );
  return fila?.n ?? 0;
}

/** Personas que eligieron avisarle a este usuario cuando registran un off (para pedirle el permiso de notificaciones). */
export async function avisosQueRecibe(db: Db, usuarioId: string) {
  return db.todos<{ pacienteId: string; nombre: string }>(
    `SELECT p.id AS pacienteId, p.nombre_preferido AS nombre FROM vinculo_acompanante v JOIN paciente p ON p.id = v.paciente_id
      WHERE v.usuario_id = ? AND v.estado_vinculo = 'activo' AND v.avisar_off = 1 AND v.eliminado_en IS NULL
        AND (p.usuario_id IS NULL OR p.usuario_id <> ?)
      ORDER BY p.nombre_preferido`,
    [usuarioId, usuarioId],
  );
}

export async function marcarAvisoVisto(db: Db, usuarioId: string, avisoId: string) {
  const propio = await db.primero('SELECT id FROM aviso_acompanante WHERE id = ? AND usuario_id = ? AND visto_en IS NULL', [avisoId, usuarioId]);
  if (!propio) return;
  await db.transaccion(() => cambiarFila(db, usuarioId, 'aviso_acompanante', avisoId, { visto_en: localAhora() }));
}
