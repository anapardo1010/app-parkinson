import { createContext, ReactNode, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { Platform } from 'react-native';
import { useFocusEffect } from 'expo-router';
import * as Notifications from 'expo-notifications';
import { abrirConexion } from '@/data/db/conexion';
import type { Db } from '@/data/db/tipos';
import { nubeConfigurada, obtenerNube } from '@/data/nube/cliente';
import { CuentaNube, cerrarSesionNube } from '@/data/nube/cuenta';
import { AccesoPaciente, contextoDeUsuario, ContextoUsuario, guardarCuentaLocal, prepararBase } from '@/data/repositorio';
import { abrirSesion } from './abrirSesion';
import { guardarUsuarioActivo, leerUsuarioActivo } from './usuarioActivo';

/**
 * Sesión real (spec 005b). La persona entra con su correo y un código (Supabase Auth); su usuario local tiene
 * el mismo id que su cuenta. La pantalla siempre lee la base local, así que la app abre sin internet.
 */

type ValorSesion = {
  db: Db | null;
  error: string | null;
  /** Ya se sabe si hay alguien dentro (base abierta y sesión revisada). */
  lista: boolean;
  contexto: ContextoUsuario | null;
  acceso: AccesoPaciente | null; // paciente que se está viendo
  version: number;
  /** Cuenta de Supabase con el correo confirmado (puede no haber terminado el registro). */
  authId: string | null;
  correoSesion: string | null;
  /** Marca el correo confirmado mientras la persona termina su registro. */
  confirmarCorreo: (authId: string, correo: string) => void;
  /** Copia la cuenta a la base local y entra. */
  activar: (cuenta: CuentaNube) => Promise<ContextoUsuario | null>;
  /** Cierra la sesión en este celular. Los datos se quedan en la nube y en la base local. */
  salir: () => Promise<void>;
  elegirPaciente: (pacienteId: string) => void;
  refrescar: () => void;
};

const Contexto = createContext<ValorSesion | null>(null);

async function sesionDeNube() {
  if (!nubeConfigurada()) return null;
  const { data } = await obtenerNube().auth.getSession();
  return data.session?.user ?? null;
}

export function ProveedorSesion({ children }: { children: ReactNode }) {
  const [db, setDb] = useState<Db | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [lista, setLista] = useState(false);
  const [contexto, setContexto] = useState<ContextoUsuario | null>(null);
  const [pacienteId, setPacienteId] = useState<string | null>(null);
  const [authId, setAuthId] = useState<string | null>(null);
  const [correoSesion, setCorreoSesion] = useState<string | null>(null);
  const [version, setVersion] = useState(0);

  useEffect(() => {
    (async () => {
      try {
        const conexion = await abrirConexion();
        await prepararBase(conexion);
        const s = await abrirSesion(conexion, { leerUsuarioActivo, sesionNube: sesionDeNube });
        setAuthId(s.authId);
        setCorreoSesion(s.correo);
        if (s.usuarioId) {
          const ctx = await contextoDeUsuario(conexion, s.usuarioId);
          setContexto(ctx);
          setPacienteId(ctx.pacientes[0]?.pacienteId ?? null);
        }
        setDb(conexion);
        setLista(true);
      } catch (e) {
        setError(e instanceof Error ? e.message : String(e));
      }
    })();
  }, []);

  const activar = useCallback(
    async (cuenta: CuentaNube) => {
      if (!db) return null;
      await guardarCuentaLocal(db, cuenta);
      await guardarUsuarioActivo(cuenta.usuario.id);
      const ctx = await contextoDeUsuario(db, cuenta.usuario.id);
      setContexto(ctx);
      setPacienteId((actual) => ctx.pacientes.find((p) => p.pacienteId === actual)?.pacienteId ?? ctx.pacientes[0]?.pacienteId ?? null);
      setAuthId(cuenta.usuario.id);
      setVersion((v) => v + 1);
      return ctx;
    },
    [db],
  );

  const salir = useCallback(async () => {
    // Los recordatorios son de esta persona: no deben seguir sonando para quien entre después.
    if (Platform.OS !== 'web') await Notifications.cancelAllScheduledNotificationsAsync().catch(() => {});
    if (nubeConfigurada()) await cerrarSesionNube(obtenerNube());
    await guardarUsuarioActivo(null);
    setContexto(null);
    setPacienteId(null);
    setAuthId(null);
    setCorreoSesion(null);
  }, []);

  const confirmarCorreo = useCallback((id: string, correo: string) => {
    setAuthId(id);
    setCorreoSesion(correo);
  }, []);

  const refrescar = useCallback(() => {
    setVersion((v) => v + 1);
    if (db && contexto) contextoDeUsuario(db, contexto.usuarioId).then(setContexto);
  }, [db, contexto]);

  const acceso = contexto?.pacientes.find((p) => p.pacienteId === pacienteId) ?? null;

  const valor = useMemo<ValorSesion>(
    () => ({
      db, error, lista, contexto, acceso, version, authId, correoSesion, confirmarCorreo, activar, salir, refrescar,
      elegirPaciente: setPacienteId,
    }),
    [db, error, lista, contexto, acceso, version, authId, correoSesion, confirmarCorreo, activar, salir, refrescar],
  );

  return <Contexto.Provider value={valor}>{children}</Contexto.Provider>;
}

export function useSesion() {
  const v = useContext(Contexto);
  if (!v) throw new Error('useSesion debe usarse dentro de ProveedorSesion');
  return v;
}

/**
 * Carga datos para una pantalla y los vuelve a cargar al regresar a ella o cuando
 * cambia algo (por ejemplo, al registrar una dosis).
 */
export function useDatos<T>(cargar: (db: Db, usuarioId: string, pacienteId: string) => Promise<T>, deps: unknown[] = []) {
  const { db, contexto, acceso, version } = useSesion();
  const [datos, setDatos] = useState<T | null>(null);
  const cargarRef = useRef(cargar);
  cargarRef.current = cargar;

  const recargar = useCallback(() => {
    if (!db || !contexto || !acceso) return;
    let vigente = true;
    cargarRef.current(db, contexto.usuarioId, acceso.pacienteId).then((r) => {
      if (vigente) setDatos(r);
    });
    return () => {
      vigente = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [db, contexto, acceso, version, ...deps]);

  useFocusEffect(recargar);
  return datos;
}
