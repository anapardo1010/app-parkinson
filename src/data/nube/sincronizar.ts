import type { Db } from '../db/tipos';
import { contextoDeUsuario, guardarCuentaLocal, prepararDosis, vaciarDatos, vaciarPaciente } from '../repositorio';
import { Avance, bajarPaciente, bajarReferencia } from './bajar';
import { Cancelada, enTransaccion, Seguir } from './cancelar';
import { ErrorDatos, NubeDatos } from './datos';
import { subir } from './subir';

/* ============ Una vuelta de sincronización (spec 005c) ============ */

export type Resultado = {
  /** `sin_sesion`: la persona tiene que volver a entrar con su correo. `cancelada`: cerró sesión a medio camino. */
  estado: 'ok' | 'sin_internet' | 'temporal' | 'sin_sesion' | 'bloqueada' | 'cancelada';
  /** Llegó algo de la nube: las pantallas deben volver a leer. */
  huboCambios: boolean;
  /** Personas que esta cuenta dejó de acompañar. Sus datos ya no están en el celular. */
  retirados: { pacienteId: string; nombre: string }[];
  /** Pacientes cuyos horarios cambiaron: hay que reprogramar sus recordatorios. */
  horariosDe: string[];
};

/** Los renglones enviados llevan datos de salud y ya no sirven: se conservan una semana, por si hay que revisar algo. */
const CONSERVAR_ENVIADOS_MS = 7 * 24 * 3600_000;

const horarios = async (db: Db, pacienteId: string) => JSON.stringify(await db.todos(
  `SELECT h.hora, h.dias_semana, p.fecha_fin FROM horario_toma h JOIN prescripcion p ON p.id = h.prescripcion_id
    WHERE h.paciente_id = ? AND h.eliminado_en IS NULL AND p.eliminado_en IS NULL ORDER BY h.id`,
  [pacienteId],
));

/**
 * Horarios que conocían los recordatorios de este celular. El renglón existe mientras falte reprogramarlos: así, si la
 * bajada se corta o la app se cierra antes, la siguiente vuelta lo vuelve a pedir.
 */
const RECORDATORIOS = 'recordatorios';

/** El celular ya programó los horarios de esta persona (o no le toca hacerlo). */
export async function recordatoriosAlDia(db: Db, pacienteId: string) {
  await db.transaccion(() => db.correr('DELETE FROM estado_sincronizacion WHERE tabla = ? AND paciente_id = ?', [RECORDATORIOS, pacienteId]));
}

export async function sincronizar(
  db: Db, nube: NubeDatos, usuarioId: string, { seguir = () => true, avanzar }: { seguir?: Seguir; avanzar?: (a: Avance) => void } = {},
): Promise<Resultado> {
  const r: Resultado = { estado: 'ok', huboCambios: false, retirados: [], horariosDe: [] };
  const continuar = () => {
    if (!seguir()) throw new Cancelada();
  };
  try {
    // Antes que la red: sin internet también hacen falta las dosis de hoy.
    await prepararDosis(db, usuarioId);
    // Sin sesión la base respondería "sin permiso" y la cola se marcaría como rechazada: mejor no intentarlo.
    if ((await nube.sesion()) !== usuarioId) return { ...r, estado: 'sin_sesion' };
    if (await nube.bloqueada()) {
      continuar();
      await vaciarDatos(db);
      return { ...r, estado: 'bloqueada', huboCambios: true };
    }

    await enTransaccion(db, seguir, () =>
      db.correr('DELETE FROM cola_envio WHERE enviado_en < ?', [new Date(Date.now() - CONSERVAR_ENVIADOS_MS).toISOString()]));
    const subida = await subir(db, nube, usuarioId, seguir);
    if (subida !== 'ok') return { ...r, estado: subida };

    // Todas las personas con datos en el celular, no solo los vínculos activos: volver a entrar o canjear otro código ya
    // pudo marcar el vínculo como retirado. Se toma antes de preguntar: quien se una mientras tanto no debe parecer retirado.
    const antes = await db.todos<{ id: string; nombre: string }>('SELECT id, nombre_preferido AS nombre FROM paciente');
    const cuenta = await nube.cuenta(usuarioId);
    if (!cuenta) return { ...r, estado: 'temporal' };
    continuar();
    await guardarCuentaLocal(db, cuenta);
    const vigentes = new Set([cuenta.pacientePropio?.id, ...cuenta.vinculos.filter((v) => v.estado_vinculo === 'activo').map((v) => v.paciente_id)]);
    for (const p of antes.filter((x) => !vigentes.has(x.id))) {
      continuar();
      await vaciarPaciente(db, p.id);
      r.retirados.push({ pacienteId: p.id, nombre: p.nombre });
      r.huboCambios = true;
    }

    await bajarReferencia(db, nube, seguir);
    for (const { pacienteId } of (await contextoDeUsuario(db, usuarioId)).pacientes) {
      const actuales = await horarios(db, pacienteId);
      await enTransaccion(db, seguir, () => db.correr(
        'INSERT INTO estado_sincronizacion (tabla, paciente_id, ultimo_visto) VALUES (?, ?, ?) ON CONFLICT(tabla, paciente_id) DO NOTHING',
        [RECORDATORIOS, pacienteId, actuales],
      ));
      const { filas } = await bajarPaciente(db, nube, pacienteId, seguir, avanzar);
      if (filas) r.huboCambios = true;
      const conocidos = await db.primero<{ ultimo_visto: string }>(
        'SELECT ultimo_visto FROM estado_sincronizacion WHERE tabla = ? AND paciente_id = ?', [RECORDATORIOS, pacienteId],
      );
      continuar();
      if ((await horarios(db, pacienteId)) !== conocidos?.ultimo_visto) r.horariosDe.push(pacienteId);
      else await recordatoriosAlDia(db, pacienteId);
    }
    continuar();
    await prepararDosis(db, usuarioId); // por si llegaron horarios nuevos
    await enTransaccion(db, seguir, () => db.correr(
      "INSERT INTO estado_sincronizacion (tabla, completa_en) VALUES ('*', ?) ON CONFLICT(tabla, paciente_id) DO UPDATE SET completa_en = excluded.completa_en",
      [new Date().toISOString()],
    ));
    return r;
  } catch (e) {
    if (e instanceof Cancelada || !seguir()) return { ...r, estado: 'cancelada' };
    // Lo que ya se guardó sirve: la siguiente vuelta sigue desde ahí.
    return { ...r, estado: e instanceof ErrorDatos && e.tipo === 'sin_internet' ? 'sin_internet' : 'temporal' };
  }
}
