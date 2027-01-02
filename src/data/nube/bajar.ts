import { momentoLocal } from '@/lib/fechas';
import type { Db, Valor } from '../db/tipos';
import { cambiarIdDosis } from '../repositorio/cola';
import { enTransaccion, Seguir } from './cancelar';
import { ErrorDatos, FilaNube, Marca, NubeDatos } from './datos';
import { TablaBajada, TABLAS_PACIENTE, TABLAS_REFERENCIA } from './tablas';

/* ============ Bajada (spec 005c) ============ */

const PAGINA = 500;
/** Un cambio puede quedar visible un poco después de su `actualizado_en`: se vuelve a pedir lo de los últimos segundos. */
const TRASLAPE_MS = 10_000;

/** Marcas del sistema: en la nube llevan zona; en el celular van en hora local, como todo lo demás. */
const MARCAS = new Set(['creado_en', 'actualizado_en', 'eliminado_en', 'revocado_en']);
const PERSONAS = ['usuario_id', 'registrado_por'];

/** La base manda microsegundos y no todos los motores de JavaScript los leen: se dejan milisegundos. */
const leerMarca = (v: string) => new Date(v.replace(/(\.\d{3})\d+/, '$1'));

const paraElCelular = (columna: string, v: FilaNube[string]): Valor =>
  v !== null && MARCAS.has(columna) ? momentoLocal(leerMarca(String(v))) : typeof v === 'boolean' ? (v ? 1 : 0) : v;

async function guardarFila(db: Db, tabla: string, fila: FilaNube, soloAgregar: boolean) {
  for (const c of PERSONAS) {
    // Una cuenta bloqueada no llega en la lista de personas, pero lo que registró sigue siendo del paciente.
    if (fila[c]) await db.correr("INSERT INTO usuario (id, nombre) VALUES (?, 'Acompañante') ON CONFLICT(id) DO NOTHING", [fila[c] as string]);
  }
  if (tabla === 'dosis_programada') {
    // La misma dosis con otro id (el servidor puede cambiarlo, spec 021): vale el de la nube.
    const otra = await db.primero<{ id: string }>(
      'SELECT id FROM dosis_programada WHERE horario_toma_id = ? AND fecha_hora_programada = ? AND id <> ?',
      [fila.horario_toma_id as string, fila.fecha_hora_programada as string, fila.id as string],
    );
    if (otra) await cambiarIdDosis(db, otra.id, fila.id as string);
  }
  const pendiente = await db.primero(
    'SELECT id FROM cola_envio WHERE tabla = ? AND registro_id = ? AND enviado_en IS NULL AND fallido_en IS NULL', [tabla, fila.id as string],
  );
  if (pendiente) return; // lo de este celular todavía no se sube: no se pisa
  const columnas = Object.keys(fila);
  const cambio = soloAgregar ? 'NOTHING' : `UPDATE SET ${columnas.filter((c) => c !== 'id').map((c) => `${c} = excluded.${c}`).join(', ')}`;
  await db.correr(
    `INSERT INTO ${tabla} (${columnas.join(', ')}) VALUES (${columnas.map(() => '?').join(', ')}) ON CONFLICT(id) DO ${cambio}`,
    columnas.map((c) => paraElCelular(c, fila[c])),
  );
}

async function bajarTabla(db: Db, nube: NubeDatos, { tabla, actualiza }: TablaBajada, pacienteId: string | null, seguir: Seguir) {
  const clave = [tabla, pacienteId ?? ''];
  const visto = await db.primero<{ ultimo_visto: string | null }>('SELECT ultimo_visto FROM estado_sincronizacion WHERE tabla = ? AND paciente_id = ?', clave);
  let desde: Marca | null = visto?.ultimo_visto
    ? { momento: new Date(leerMarca(visto.ultimo_visto).getTime() - TRASLAPE_MS).toISOString(), id: null }
    : null;
  let filas = 0;
  // Si una fila no se puede guardar (su padre todavía no llega, o es de una versión más nueva de la app), las demás
  // siguen, pero la marca se queda antes de ella para volver a pedirla.
  let completa = true;
  for (;;) {
    const pagina = await nube.pagina(tabla, { pacienteId, desde, limite: PAGINA });
    if (pagina.length) {
      await enTransaccion(db, seguir, async () => {
        for (const fila of pagina) {
          try {
            await guardarFila(db, tabla, fila, pacienteId === null && !actualiza);
          } catch {
            completa = false;
          }
          if (completa) {
            await db.correr(
              `INSERT INTO estado_sincronizacion (tabla, paciente_id, ultimo_visto) VALUES (?, ?, ?)
               ON CONFLICT(tabla, paciente_id) DO UPDATE SET ultimo_visto = excluded.ultimo_visto`,
              [...clave, fila.actualizado_en as string],
            );
          }
        }
      });
      const ultima = pagina[pagina.length - 1];
      desde = { momento: ultima.actualizado_en as string, id: ultima.id as string };
      filas += pagina.length;
    }
    if (pagina.length < PAGINA) return filas;
  }
}

export type Avance = { paso: number; de: number; nombre: string };

/** Baja lo que cambió de una persona. La nube ya filtra a lo que esta cuenta puede ver (005a). */
export async function bajarPaciente(db: Db, nube: NubeDatos, pacienteId: string, seguir: Seguir, avanzar?: (a: Avance) => void) {
  const personas = await nube.personas(pacienteId);
  await enTransaccion(db, seguir, async () => {
    for (const p of personas) {
      await db.correr('INSERT INTO usuario (id, nombre) VALUES (?, ?) ON CONFLICT(id) DO UPDATE SET nombre = excluded.nombre', [p.id, p.nombre]);
    }
  });
  let filas = 0;
  for (const [i, t] of TABLAS_PACIENTE.entries()) {
    avanzar?.({ paso: i + 1, de: TABLAS_PACIENTE.length, nombre: t.nombre });
    filas += await bajarTabla(db, nube, t, pacienteId, seguir);
  }
  await bajarTelefono(db, nube, pacienteId, seguir);
  return { filas };
}

/** El teléfono de la persona, para el botón "Llamar" de los avisos (spec 015). Va en su usuario, después de su paciente. */
async function bajarTelefono(db: Db, nube: NubeDatos, pacienteId: string, seguir: Seguir) {
  let telefono: string | null;
  try {
    telefono = await nube.telefono(pacienteId);
  } catch (e) {
    // La nube todavía no tiene la migración 0010: sin teléfono, lo demás sigue.
    if (e instanceof ErrorDatos && e.tipo === 'rechazo') return;
    throw e;
  }
  await enTransaccion(db, seguir, () => db.correr(
    `UPDATE usuario SET telefono = ? WHERE id = (SELECT usuario_id FROM paciente WHERE id = ?)
        AND telefono IS NOT ?
        AND NOT EXISTS (SELECT 1 FROM cola_envio WHERE tabla = 'usuario' AND registro_id = usuario.id AND enviado_en IS NULL AND fallido_en IS NULL)`,
    [telefono, pacienteId, telefono],
  ));
}

/** Lo que publicó el equipo y esta versión de la app no trae: medicamentos, cuestionarios, contactos del directorio y contenido. */
export async function bajarReferencia(db: Db, nube: NubeDatos, seguir: Seguir) {
  for (const t of TABLAS_REFERENCIA) {
    try {
      await bajarTabla(db, nube, t, null, seguir);
    } catch (e) {
      // Ningún registro depende del directorio ni del contenido: si la nube no los puede dar (le falta una migración), los datos de salud siguen.
      if (!(t.actualiza && e instanceof ErrorDatos && e.tipo === 'rechazo')) throw e;
    }
  }
}
