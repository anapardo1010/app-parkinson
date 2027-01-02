import type { SupabaseClient } from '@supabase/supabase-js';
import { buscarCuenta, CuentaNube } from './cuenta';
import { ErrorNube } from './errores';
import { columnasDe } from './tablas';

/* ============ La nube vista por la sincronización (spec 005c) ============ */

export type FilaNube = Record<string, string | number | boolean | null>;

/**
 *  - sin_internet: no se llegó al servidor. Se reintenta.
 *  - temporal: el servidor no pudo ahora (saturado, sesión por renovar). Se reintenta.
 *  - rechazo: la base no acepta este registro (permiso retirado, dato inválido). Reintentar solo no lo arregla.
 */
export class ErrorDatos extends Error {
  constructor(public tipo: 'sin_internet' | 'temporal' | 'rechazo', mensaje: string) {
    super(mensaje);
    this.name = 'ErrorDatos';
  }
}

/** Desde dónde sigue la bajada. Sin `id`, incluye el momento; con `id`, continúa después de esa fila. */
export type Marca = { momento: string; id: string | null };

export interface NubeDatos {
  /** Cuenta con sesión vigente, o null si venció o la cerraron. Sin red lanza `sin_internet`. */
  sesion(): Promise<string | null>;
  bloqueada(): Promise<boolean>;
  cuenta(usuarioId: string): Promise<CuentaNube | null>;
  personas(pacienteId: string): Promise<{ id: string; nombre: string }[]>;
  /** Teléfono que escribió la persona con Parkinson, para llamarle desde un aviso (spec 015). */
  telefono(pacienteId: string): Promise<string | null>;
  /** Si el id ya existe no hace nada: reenviar no duplica. */
  insertar(tabla: string, fila: FilaNube): Promise<void>;
  /** Cuántas filas cambiaron. Sin permiso la base no da error: cambia 0. */
  actualizar(tabla: string, id: string, cambios: FilaNube): Promise<number>;
  existe(tabla: string, id: string): Promise<boolean>;
  /** Filas por orden de cambio. `pacienteId` null en lo que publica el equipo. */
  pagina(tabla: string, p: { pacienteId: string | null; desde: Marca | null; limite: number }): Promise<FilaNube[]>;
}

type Respuesta = { data: unknown; error: { code?: string; message?: string } | null; status: number };

/**
 * Fallas de la base que se quitan solas: conexión, transacción, recursos, reinicio. También una columna que la base aún
 * no tiene (42703, PGRST204): la app es más nueva y falta aplicar la migración. El resto depende del registro.
 */
const PASAJERO = /^(08|40|53|57|58|42703|PGRST0|PGRST204|PGRST3)/;

export function clasificarRespuesta(r: Pick<Respuesta, 'error' | 'status'>): ErrorDatos {
  const codigo = r.error?.code ?? '';
  const mensaje = [codigo, r.error?.message].filter(Boolean).join(' ') || `estado ${r.status}`;
  if (r.status === 0) return new ErrorDatos('sin_internet', mensaje);
  if (PASAJERO.test(codigo) || [401, 408, 429].includes(r.status) || (r.status >= 500 && !codigo)) return new ErrorDatos('temporal', mensaje);
  return new ErrorDatos('rechazo', mensaje);
}

async function pedir<T>(consulta: PromiseLike<Respuesta>): Promise<T> {
  let r: Respuesta;
  try {
    r = await consulta;
  } catch (e) {
    throw new ErrorDatos('sin_internet', String(e));
  }
  if (r.error) throw clasificarRespuesta(r);
  return r.data as T;
}

export function nubeSupabase(c: SupabaseClient): NubeDatos {
  return {
    async sesion() {
      const { data, error } = await c.auth.getSession();
      // Sin red, renovar la sesión falla con AuthRetryableFetchError: no es que haya vencido.
      if (error?.name === 'AuthRetryableFetchError') throw new ErrorDatos('sin_internet', error.message);
      return data.session?.user.id ?? null;
    },
    bloqueada: async () => (await pedir<boolean>(c.rpc('cuenta_bloqueada'))) === true,
    async cuenta(usuarioId) {
      try {
        return await buscarCuenta(c, usuarioId);
      } catch (e) {
        const tipo = e instanceof ErrorNube && e.tipo === 'sin_internet' ? 'sin_internet' : 'temporal';
        throw new ErrorDatos(tipo, String(e));
      }
    },
    personas: (pacienteId) => pedir(c.rpc('personas_de_paciente', { paciente_id: pacienteId })),
    telefono: (pacienteId) => pedir<string | null>(c.rpc('telefono_de_paciente', { paciente_id: pacienteId })),
    async insertar(tabla, fila) {
      await pedir(c.from(tabla).upsert(fila, { onConflict: 'id', ignoreDuplicates: true }));
    },
    async actualizar(tabla, id, cambios) {
      return (await pedir<unknown[]>(c.from(tabla).update(cambios).eq('id', id).select('id'))).length;
    },
    async existe(tabla, id) {
      return (await pedir<unknown[]>(c.from(tabla).select('id').eq('id', id))).length > 0;
    },
    pagina(tabla, { pacienteId, desde, limite }) {
      let q = c.from(tabla).select(columnasDe(tabla));
      if (pacienteId !== null) q = q.eq(tabla === 'paciente' ? 'id' : 'paciente_id', pacienteId);
      // `medicamento` también guarda lo que escribió cada persona: eso baja con su paciente (spec 022).
      else if (tabla === 'medicamento') q = q.is('paciente_id', null);
      if (desde) {
        q = desde.id === null
          ? q.gte('actualizado_en', desde.momento)
          : q.or(`actualizado_en.gt."${desde.momento}",and(actualizado_en.eq."${desde.momento}",id.gt."${desde.id}")`);
      }
      return pedir<FilaNube[]>(q.order('actualizado_en').order('id').limit(limite) as unknown as PromiseLike<Respuesta>);
    },
  };
}
