import type { SupabaseClient } from '@supabase/supabase-js';

type Fila = Record<string, unknown>;

/**
 * Supabase simulado en memoria para las pruebas: tablas como listas y solo los filtros que usa la app
 * (select, eq, in, maybeSingle, insert y rpc). No aplica reglas de acceso: esas se prueban con pgTAP.
 */
export function crearNubeSimulada(inicial: Record<string, Fila[]> = {}) {
  const tablas: Record<string, Fila[]> = { ...inicial };
  const rpc = jest.fn(async (_nombre: string, _args?: object): Promise<{ data: unknown; error: unknown }> => ({ data: [], error: null }));
  let falla: unknown = null;

  const from = (tabla: string) => {
    const filtros: ((f: Fila) => boolean)[] = [];
    const resultado = () => {
      if (falla) return { data: null, error: falla };
      return { data: (tablas[tabla] ?? []).filter((f) => filtros.every((p) => p(f))), error: null };
    };
    const consulta = {
      select: () => consulta,
      eq: (col: string, v: unknown) => (filtros.push((f) => f[col] === v), consulta),
      in: (col: string, vs: unknown[]) => (filtros.push((f) => vs.includes(f[col])), consulta),
      maybeSingle: async () => {
        const r = resultado();
        return { data: (r.data as Fila[] | null)?.[0] ?? null, error: r.error };
      },
      then: (ok: (r: ReturnType<typeof resultado>) => unknown, mal?: (e: unknown) => unknown) => Promise.resolve(resultado()).then(ok, mal),
      insert: async (filas: Fila | Fila[]) => {
        if (falla) return { data: null, error: falla };
        (tablas[tabla] ??= []).push(...(Array.isArray(filas) ? filas : [filas]));
        return { data: null, error: null };
      },
    };
    return consulta;
  };

  const cliente = { from, rpc } as unknown as SupabaseClient;
  return { cliente, tablas, rpc, fallarCon: (e: unknown) => (falla = e) };
}
