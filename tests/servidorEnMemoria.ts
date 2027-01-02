import { ErrorDatos, FilaNube, NubeDatos } from '@/data/nube/datos';
import type { CuentaNube } from '@/data/nube/cuenta';
import { ANA, LUIS, PACIENTE, VINCULO } from './personasPrueba';

/**
 * Servidor simulado (misma interfaz que Supabase) con las reglas de 005a que importan para sincronizar: permisos,
 * autoría, fuente, on conflict do nothing, 0 filas sin permiso y bloqueo. Las reglas de verdad se prueban con pgTAP.
 */
export function crearServidor({ permisoLuis = 'ver_registrar', conLuis = true } = {}) {
  const tablas: Record<string, FilaNube[]> = {
    usuario: [{ id: ANA, nombre: 'Ana' }, { id: LUIS, nombre: 'Luis' }],
    paciente: [], vinculo_acompanante: [],
  };
  let reloj = Date.now() - 3600_000;
  const marca = () => new Date((reloj += 20)).toISOString().replace('Z', '456+00:00');
  const poner = (tabla: string, fila: FilaNube) => {
    const m = marca();
    (tablas[tabla] ??= []).push({ creado_en: m, eliminado_en: null, ...fila, actualizado_en: m });
  };
  poner('paciente', { id: PACIENTE, usuario_id: ANA, nombre_preferido: 'Ana', anio_nacimiento: null, sexo: null, estado_codigo: null, anio_diagnostico: null });
  if (conLuis) {
    poner('vinculo_acompanante', {
      id: VINCULO, paciente_id: PACIENTE, usuario_id: LUIS, parentesco_codigo: null, permiso_codigo: permisoLuis, estado_vinculo: 'activo', revocado_en: null, avisar_off: false,
    });
  }
  const s = {
    tablas, poner, sinRed: false, sinTelefono: false, perderRespuesta: false, bloqueadas: new Set<string>(), envios: [] as string[], alPedir: async (_que: string) => {},
    cambiar(tabla: string, id: string, cambios: FilaNube) {
      const f = tablas[tabla]?.find((x) => x.id === id);
      if (f) Object.assign(f, cambios, { actualizado_en: marca() });
    },
    conectar(yo: string, { sesion = yo as string | null } = {}): NubeDatos {
      const vinculo = (p: unknown) => tablas.vinculo_acompanante.find((v) => v.paciente_id === p && v.usuario_id === yo && v.estado_vinculo === 'activo');
      const dueno = (p: unknown) => tablas.paciente.some((x) => x.id === p && x.usuario_id === yo);
      const ver = (p: unknown) => !s.bloqueadas.has(yo) && (dueno(p) || !!vinculo(p));
      const registrar = (p: unknown) => ver(p) && (dueno(p) || vinculo(p)?.permiso_codigo === 'ver_registrar');
      const pedir = async (que: string) => {
        await s.alPedir(que);
        if (s.sinRed) throw new ErrorDatos('sin_internet', 'sin red');
      };
      const responder = () => {
        if (s.perderRespuesta) {
          s.perderRespuesta = false;
          throw new ErrorDatos('sin_internet', 'se perdió la respuesta');
        }
      };
      return {
        async sesion() { await pedir('sesion'); return sesion; },
        async bloqueada() { await pedir('bloqueada'); return s.bloqueadas.has(yo); },
        async cuenta(): Promise<CuentaNube> {
          await pedir('cuenta');
          const propio = tablas.paciente.find((p) => p.usuario_id === yo);
          return {
            usuario: { id: yo, nombre: String(tablas.usuario.find((u) => u.id === yo)!.nombre), correo: null },
            pacientePropio: propio ? { id: String(propio.id), nombre_preferido: String(propio.nombre_preferido) } : null,
            consentimientos: [],
            vinculos: tablas.vinculo_acompanante.filter((v) => v.usuario_id === yo).map((v) => ({
              id: String(v.id), paciente_id: String(v.paciente_id), nombre_preferido: 'Ana', permiso_codigo: String(v.permiso_codigo),
              parentesco_codigo: null, estado_vinculo: String(v.estado_vinculo),
            })),
          };
        },
        async personas(p) {
          await pedir('personas');
          return ver(p) ? tablas.usuario.filter((u) => !s.bloqueadas.has(String(u.id))).map((u) => ({ id: String(u.id), nombre: String(u.nombre) })) : [];
        },
        async telefono(p) {
          await pedir('telefono');
          if (s.sinTelefono) throw new ErrorDatos('rechazo', 'PGRST202 no existe telefono_de_paciente');
          const dueno = tablas.paciente.find((x) => x.id === p)?.usuario_id;
          return ver(p) ? ((tablas.usuario.find((u) => u.id === dueno)?.telefono as string | null) ?? null) : null;
        },
        async insertar(tabla, fila) {
          await pedir(`insertar ${tabla}`);
          s.envios.push(`insertar ${tabla}`);
          if (tabla === 'reporte_contacto' ? fila.usuario_id !== yo : !registrar(fila.paciente_id)) throw new ErrorDatos('rechazo', '42501');
          if (!tablas[tabla]?.some((f) => f.id === fila.id)) {
            const autor: FilaNube = 'registrado_por' in fila ? { registrado_por: yo } : {};
            const fuente: FilaNube = 'fuente' in fila ? { fuente: dueno(fila.paciente_id) ? 'paciente' : 'observado' } : {};
            poner(tabla, { ...fila, ...autor, ...fuente });
          }
          responder();
        },
        async actualizar(tabla, id, cambios) {
          await pedir(`actualizar ${tabla}`);
          s.envios.push(`actualizar ${tabla}`);
          const f = tablas[tabla]?.find((x) => x.id === id);
          const propio = tabla === 'reporte_contacto' || tabla === 'usuario' ? (f?.usuario_id ?? f?.id) === yo : registrar(f?.paciente_id);
          if (!f || !propio) return 0;
          s.cambiar(tabla, id, cambios);
          responder();
          return 1;
        },
        async existe(tabla, id) {
          await pedir('existe');
          return !!tablas[tabla]?.some((f) => f.id === id && ver(f.paciente_id));
        },
        async pagina(tabla, { pacienteId, desde, limite }) {
          await pedir(`pagina ${tabla}`);
          return (tablas[tabla] ?? [])
            .filter((f) => pacienteId === null || (tabla === 'paciente' ? f.id : f.paciente_id) === pacienteId)
            .filter((f) => (pacienteId === null ? !f.paciente_id : ver(pacienteId)))
            .filter((f) => {
              if (!desde) return true;
              const [a, b] = [Date.parse(String(f.actualizado_en)), Date.parse(desde.momento)];
              return desde.id === null ? a >= b : a > b || (a === b && String(f.id) > desde.id);
            })
            .sort((x, y) => Date.parse(String(x.actualizado_en)) - Date.parse(String(y.actualizado_en)) || String(x.id).localeCompare(String(y.id)))
            .slice(0, limite).map((f) => ({ ...f }));
        },
      };
    },
  };
  return s;
}
export type Servidor = ReturnType<typeof crearServidor>;
