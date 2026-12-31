import type { Db } from '../db/tipos';
import { enTransaccion, Seguir } from './cancelar';
import { ErrorDatos, FilaNube, NubeDatos } from './datos';

/* ============ Subida (spec 005c) ============ */

type Renglon = { id: number; tabla: string; registro_id: string; operacion: 'insertar' | 'actualizar'; carga: string; paciente_id: string | null };

async function enviar(nube: NubeDatos, r: Renglon) {
  const carga = JSON.parse(r.carga) as FilaNube;
  if (r.operacion === 'actualizar') {
    if ((await nube.actualizar(r.tabla, r.registro_id, carga)) === 0) throw new ErrorDatos('rechazo', 'sin permiso para cambiar este registro');
    return;
  }
  try {
    await nube.insertar(r.tabla, carga);
  } catch (e) {
    // Pudo haber llegado en un intento anterior y ya no cumplir la regla (p. ej. un aviso que después se apagó).
    if (e instanceof ErrorDatos && e.tipo === 'rechazo' && (await nube.existe(r.tabla, r.registro_id))) return;
    throw e;
  }
}

/**
 * Sube la cola de esta cuenta en el orden en que se registró. Un rechazo se marca y no detiene a los demás; sin red (o
 * con el servidor ocupado) se detiene ahí, para no perder el orden, y se reintenta después.
 */
export async function subir(db: Db, nube: NubeDatos, usuarioId: string, seguir: Seguir): Promise<'ok' | 'sin_internet' | 'temporal'> {
  let ultimo = 0;
  for (;;) {
    // De uno en uno: mientras se envía, la persona puede seguir registrando.
    const r = await db.primero<Renglon>(
      `SELECT id, tabla, registro_id, operacion, carga, paciente_id FROM cola_envio
        WHERE usuario_id = ? AND enviado_en IS NULL AND fallido_en IS NULL AND id > ? ORDER BY id LIMIT 1`,
      [usuarioId, ultimo],
    );
    if (!r) return 'ok';
    ultimo = r.id;
    let error: ErrorDatos | null = null;
    try {
      await enviar(nube, r);
    } catch (e) {
      error = e instanceof ErrorDatos ? e : new ErrorDatos('temporal', String(e));
    }
    const ahora = new Date().toISOString();
    await enTransaccion(db, seguir, async () => {
      if (!error) {
        await db.correr('UPDATE cola_envio SET enviado_en = ?, ultimo_error = NULL WHERE id = ?', [ahora, r.id]);
      } else {
        await db.correr('UPDATE cola_envio SET intentos = intentos + 1, ultimo_error = ?, fallido_en = ? WHERE id = ?', [
          error.message, error.tipo === 'rechazo' ? ahora : null, r.id,
        ]);
        // El celular muestra un cambio que la nube no aceptó: se vuelve a bajar esa tabla para mostrar lo que vale.
        if (error.tipo === 'rechazo' && r.operacion === 'actualizar') {
          await db.correr('DELETE FROM estado_sincronizacion WHERE tabla = ? AND paciente_id = ?', [r.tabla, r.paciente_id ?? '']);
        }
      }
    });
    if (error && error.tipo !== 'rechazo') return error.tipo;
  }
}
