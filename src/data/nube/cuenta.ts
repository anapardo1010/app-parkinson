import type { SupabaseClient } from '@supabase/supabase-js';
import { CONSENTIMIENTO_INVESTIGACION_ACTIVO } from '@/config/investigacion';
import { nuevoId } from '@/lib/id';
import { clasificarError, datosOError, ErrorNube } from './errores';

/* ============ Cuenta en la nube (tablas de 005a) ============ */

export type CuentaNube = {
  usuario: { id: string; nombre: string; correo: string | null };
  pacientePropio: { id: string; nombre_preferido: string } | null;
  vinculos: {
    id: string; paciente_id: string; nombre_preferido: string; permiso_codigo: string;
    parentesco_codigo: string | null; estado_vinculo: string;
  }[];
  consentimientos: {
    id: string; paciente_id: string | null; tipo_consentimiento_codigo: string; documento_legal_id: string;
    otorgado: boolean; registrado_en: string;
  }[];
};

/** Documentos vigentes (supabase/migrations/0004). Los reemplaza la fase B del spec 013. */
const DOCUMENTO = { aviso_privacidad: 'doc-aviso-v1', investigacion: 'doc-investigacion-v1' } as const;

type Fila = Record<string, unknown>;
const vigente = (f: Fila) => f.eliminado_en == null;

/** Lo que la nube sabe de esta cuenta. `null` si la persona confirmó su correo pero no terminó el registro. */
export async function buscarCuenta(c: SupabaseClient, authId: string): Promise<CuentaNube | null> {
  try {
    const usuario = datosOError(await c.from('usuario').select('id, nombre, correo').eq('id', authId).maybeSingle()) as CuentaNube['usuario'] | null;
    if (!usuario) return null;
    const propios = (datosOError(await c.from('paciente').select('id, nombre_preferido, eliminado_en').eq('usuario_id', authId)) ?? []) as Fila[];
    const propio = propios.find(vigente);
    const vinculos = ((datosOError(
      await c.from('vinculo_acompanante')
        .select('id, paciente_id, permiso_codigo, parentesco_codigo, estado_vinculo, eliminado_en').eq('usuario_id', authId),
    ) ?? []) as Fila[]).filter(vigente);
    // Los retirados también llegan, para que el celular del acompañante sepa que perdió el acceso.
    const ids = vinculos.filter((v) => v.estado_vinculo === 'activo').map((v) => v.paciente_id as string);
    const acompanados = ids.length
      ? ((datosOError(await c.from('paciente').select('id, nombre_preferido').in('id', ids)) ?? []) as Fila[])
      : [];
    const consentimientos = (datosOError(
      await c.from('consentimiento')
        .select('id, paciente_id, tipo_consentimiento_codigo, documento_legal_id, otorgado, registrado_en').eq('usuario_id', authId),
    ) ?? []) as CuentaNube['consentimientos'];
    return {
      usuario: { id: usuario.id, nombre: usuario.nombre, correo: usuario.correo ?? null },
      pacientePropio: propio ? { id: propio.id as string, nombre_preferido: propio.nombre_preferido as string } : null,
      vinculos: vinculos.flatMap((v) => {
        const p = acompanados.find((a) => a.id === v.paciente_id);
        // Activo pero sin paciente visible (bloqueado o eliminado): se trata como retirado.
        const activo = v.estado_vinculo === 'activo' && !!p;
        if (v.estado_vinculo !== 'activo' && v.estado_vinculo !== 'retirado') return [];
        return [{
          id: v.id as string, paciente_id: v.paciente_id as string, nombre_preferido: (p?.nombre_preferido as string) ?? '',
          permiso_codigo: v.permiso_codigo as string, parentesco_codigo: (v.parentesco_codigo as string | null) ?? null,
          estado_vinculo: activo ? 'activo' : 'retirado',
        }];
      }),
      consentimientos,
    };
  } catch (e) {
    throw e instanceof ErrorNube ? e : new ErrorNube(clasificarError(e));
  }
}

export type DatosRegistro = {
  authId: string; correo: string; nombre: string; rol: 'paciente' | 'acompanante';
  aviso: boolean; investigacion: boolean; aceptadoEn: string;
};

/**
 * Crea la cuenta al terminar el registro: usuario, paciente (si tiene Parkinson) y los consentimientos con su
 * documento y la hora en que tocó "Acepto". El de investigación solo con CONSENTIMIENTO_INVESTIGACION_ACTIVO. Si se repite (se perdió la respuesta), no duplica usuario ni paciente.
 */
export async function crearCuenta(
  c: SupabaseClient, d: DatosRegistro, opciones = { investigacion: CONSENTIMIENTO_INVESTIGACION_ACTIVO },
): Promise<CuentaNube> {
  try {
    const previa = await buscarCuenta(c, d.authId);
    if (!previa) datosOError(await c.from('usuario').insert({ id: d.authId, nombre: d.nombre, correo: d.correo }));
    let pacienteId = previa?.pacientePropio?.id ?? null;
    if (d.rol === 'paciente' && !pacienteId) {
      pacienteId = nuevoId();
      datosOError(await c.from('paciente').insert({ id: pacienteId, usuario_id: d.authId, nombre_preferido: d.nombre }));
    }
    if (!previa?.consentimientos.length) {
      const fila = (tipo: keyof typeof DOCUMENTO, otorgado: boolean, paciente: string | null) => ({
        id: nuevoId(), usuario_id: d.authId, paciente_id: paciente, tipo_consentimiento_codigo: tipo,
        documento_legal_id: DOCUMENTO[tipo], otorgado, registrado_en: d.aceptadoEn,
      });
      const filas = [fila('aviso_privacidad', d.aviso, null)];
      // La participación en investigación la decide solo la persona con Parkinson, y solo cuando la app ya muestra
      // el texto aprobado (src/config/investigacion.ts).
      if (opciones.investigacion && d.rol === 'paciente') filas.push(fila('investigacion', d.investigacion, pacienteId));
      datosOError(await c.from('consentimiento').insert(filas));
    }
    const cuenta = await buscarCuenta(c, d.authId);
    if (!cuenta) throw new ErrorNube('desconocido');
    return cuenta;
  } catch (e) {
    throw e instanceof ErrorNube ? e : new ErrorNube(clasificarError(e));
  }
}

/* ============ Invitaciones (supabase/migrations/0003) ============ */

export type ResultadoCanje =
  | 'ok' | 'codigo_invalido' | 'codigo_vencido' | 'codigo_usado' | 'es_su_paciente' | 'demasiados_intentos'
  | 'sin_internet' | 'desconocido';

export const MENSAJES_CANJE: Record<Exclude<ResultadoCanje, 'ok'>, string> = {
  codigo_invalido: 'Ese código no existe. Revise las letras y los números, o pida uno nuevo.',
  codigo_vencido: 'Ese código ya venció: dura 48 horas. Pida uno nuevo a la persona que acompaña.',
  codigo_usado: 'Ese código ya se usó. Pida uno nuevo a la persona que acompaña.',
  es_su_paciente: 'Ese código es de su propia cuenta. Compártalo con quien le acompaña.',
  demasiados_intentos: 'Hubo demasiados intentos. Espere una hora y vuelva a intentarlo.',
  sin_internet: 'Para unirse necesita internet. Revise su conexión e intente de nuevo.',
  desconocido: 'No pudimos revisar el código. Intente de nuevo en un momento.',
};

const limpiarInvitacion = (texto: string) => texto.toUpperCase().replace(/[^A-Z0-9]/g, '');

export async function canjearCodigo(c: SupabaseClient, codigo: string): Promise<{ resultado: ResultadoCanje; pacienteId: string | null }> {
  try {
    const { data, error } = await c.rpc('canjear_invitacion', { codigo: limpiarInvitacion(codigo) });
    if (error) {
      const tipo = clasificarError(error);
      return { resultado: tipo === 'sin_internet' ? 'sin_internet' : 'desconocido', pacienteId: null };
    }
    const fila = (data as { resultado: ResultadoCanje; paciente_id: string | null }[] | null)?.[0];
    return fila ? { resultado: fila.resultado, pacienteId: fila.paciente_id } : { resultado: 'desconocido', pacienteId: null };
  } catch (e) {
    return { resultado: clasificarError(e) === 'sin_internet' ? 'sin_internet' : 'desconocido', pacienteId: null };
  }
}

/** El código existe solo en la nube (su huella); la app lo muestra una vez como "ABC 234". */
export async function crearInvitacionNube(
  c: SupabaseClient, pacienteId: string, permiso: 'ver_registrar' | 'solo_ver',
): Promise<{ codigo: string; expira: string }> {
  try {
    const fila = (datosOError(await c.rpc('crear_invitacion', { paciente_id: pacienteId, permiso })) as { codigo: string; expira_en: string }[])[0];
    if (!fila) throw new ErrorNube('desconocido');
    return { codigo: `${fila.codigo.slice(0, 3)} ${fila.codigo.slice(3)}`, expira: fila.expira_en };
  } catch (e) {
    throw e instanceof ErrorNube ? e : new ErrorNube(clasificarError(e));
  }
}

/** La paciente retira a un acompañante: también en la nube, para que deje de ver sus datos en su celular. */
export async function retirarVinculoNube(c: SupabaseClient, vinculoId: string) {
  try {
    datosOError(await c.from('vinculo_acompanante').update({ estado_vinculo: 'retirado' }).eq('id', vinculoId));
  } catch (e) {
    throw e instanceof ErrorNube ? e : new ErrorNube(clasificarError(e));
  }
}

/** Cierra la sesión solo en este celular. Sin internet no falla: la sesión local se borra igual. */
export async function cerrarSesionNube(c: SupabaseClient) {
  try {
    await c.auth.signOut({ scope: 'local' });
  } catch {
    // sin red: supabase-js ya borró la sesión guardada
  }
}
