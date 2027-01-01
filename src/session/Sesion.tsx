import { createContext, ReactNode, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { AppState, Platform } from 'react-native';
import { useFocusEffect } from 'expo-router';
import * as Network from 'expo-network';
import * as Notifications from 'expo-notifications';
import { abrirConexion } from '@/data/db/conexion';
import type { Db } from '@/data/db/tipos';
import { nubeConfigurada, obtenerNube } from '@/data/nube/cliente';
import type { Avance } from '@/data/nube/bajar';
import { CuentaNube, cerrarSesionNube } from '@/data/nube/cuenta';
import { nubeSupabase } from '@/data/nube/datos';
import { crearMotor, Motor } from '@/data/nube/motor';
import { recordatoriosAlDia, Resultado, sincronizar } from '@/data/nube/sincronizar';
import {
  AccesoPaciente, avisosQueRecibe, contextoDeUsuario, ContextoUsuario, entrarConCuenta, prepararBase, prepararDosis, tratamientoActual, vaciarDatos,
} from '@/data/repositorio';
import { escucharCola } from '@/data/repositorio/cola';
import { irSinRegreso } from '@/features/registro/navegar';
import { avisar } from '@/lib/avisar';
import { fijarDestinatario, LlamarRpc, registrarDispositivo, soltarDispositivo, soltarPendiente } from '@/notifications/dispositivo';
import { pedirAvisosApoyo } from '@/notifications/permisos';
import { actualizarRecordatorios, ofrecerRecordatorios, quitarRecordatorios, quitarTodo, rearmarRecordatorios } from '@/notifications/recordatorios';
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
  /** Cierra la sesión y vacía los datos de este celular (siguen en la nube). Antes, avisar si falta algo por enviar. */
  salir: () => Promise<void>;
  elegirPaciente: (pacienteId: string) => void;
  refrescar: () => void;
  /** Sincroniza ya (spec 005c). Null mientras nadie ha entrado. */
  sincronizarAhora: (() => Promise<Resultado>) | null;
  /** En qué va la bajada, para la pantalla de espera. */
  avance: Avance | null;
  /** La sesión de Supabase venció: hay que volver a entrar con el correo. Lo registrado se conserva. */
  sesionVencida: boolean;
};

const Contexto = createContext<ValorSesion | null>(null);

const rpcNube: LlamarRpc = (fn, args) => obtenerNube().rpc(fn, args);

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
  const [motor, setMotor] = useState<Motor | null>(null);
  const [avance, setAvance] = useState<Avance | null>(null);
  const [sesionVencida, setSesionVencida] = useState(false);
  /** Detiene la sincronización de inmediato: después de llamarla no se escribe nada más en la base local. */
  const cerrarSincronizacion = useRef(() => {});
  /** Lo que se hace al terminar una vuelta (recordatorios, avisos). Al salir hay que esperarlo. */
  const alTerminarEnCurso = useRef<Promise<void>>(Promise.resolve());

  useEffect(() => {
    (async () => {
      try {
        const conexion = await abrirConexion();
        await prepararBase(conexion);
        const s = await abrirSesion(conexion, { leerUsuarioActivo, sesionNube: sesionDeNube });
        setAuthId(s.authId);
        setCorreoSesion(s.correo);
        if (s.usuarioId) {
          await prepararDosis(conexion, s.usuarioId);
          await rearmarRecordatorios().catch(() => {});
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
      if (contexto && contexto.usuarioId !== cuenta.usuario.id) cerrarSincronizacion.current();
      await entrarConCuenta(db, cuenta);
      await prepararDosis(db, cuenta.usuario.id);
      await guardarUsuarioActivo(cuenta.usuario.id);
      const ctx = await contextoDeUsuario(db, cuenta.usuario.id);
      setContexto(ctx);
      setPacienteId((actual) => ctx.pacientes.find((p) => p.pacienteId === actual)?.pacienteId ?? ctx.pacientes[0]?.pacienteId ?? null);
      setAuthId(cuenta.usuario.id);
      setSesionVencida(false);
      setVersion((v) => v + 1);
      return ctx;
    },
    [db, contexto],
  );

  const salir = useCallback(async () => {
    // Primero se detiene la sincronización: podría estar programando recordatorios.
    cerrarSincronizacion.current();
    await alTerminarEnCurso.current.catch(() => {});
    // Los recordatorios son de esta persona: no deben seguir sonando para quien entre después.
    await quitarTodo().catch(() => {});
    fijarDestinatario(null);
    // Primero se vacía: cerrar la sesión en la nube puede tardar sin internet.
    if (db) await vaciarDatos(db);
    if (nubeConfigurada()) {
      // Con la sesión todavía abierta: este celular deja de recibir los avisos de apoyo de esta cuenta (spec 015).
      await soltarDispositivo(rpcNube).catch(() => {});
      await cerrarSesionNube(obtenerNube());
    }
    await guardarUsuarioActivo(null);
    setContexto(null);
    setPacienteId(null);
    setAuthId(null);
    setCorreoSesion(null);
    setSesionVencida(false);
  }, [db]);

  const confirmarCorreo = useCallback((id: string, correo: string) => {
    setAuthId(id);
    setCorreoSesion(correo);
  }, []);

  const refrescar = useCallback(() => {
    setVersion((v) => v + 1);
    if (db && contexto) {
      // Si mientras tanto cerró la sesión, no hay que volver a abrirla.
      contextoDeUsuario(db, contexto.usuarioId).then((ctx) => setContexto((actual) => (actual?.usuarioId === ctx.usuarioId ? ctx : actual)));
    }
  }, [db, contexto]);

  const usuarioId = contexto?.usuarioId ?? null;
  useEffect(() => {
    fijarDestinatario(usuarioId);
  }, [usuarioId]);

  // Sesión cerrada sin internet (spec 015): en cuanto haya red, este celular deja de recibir los avisos de esa cuenta.
  // Solo con nadie dentro: si alguien entró, registrar su celular ya lo resolvió.
  useEffect(() => {
    if (!lista || usuarioId || !nubeConfigurada()) return;
    const intentar = () => void soltarPendiente(rpcNube).catch(() => {});
    intentar();
    const red = Network.addNetworkStateListener((e) => {
      if (e.isInternetReachable ?? e.isConnected) intentar();
    });
    return () => red.remove();
  }, [lista, usuarioId]);

  useEffect(() => {
    if (!db || !usuarioId || !nubeConfigurada()) return;
    let dentro = true;
    const nube = nubeSupabase(obtenerNube());
    /** Se ofrece una vez por sesión: si dice "Ahora no", no se insiste en cada sincronización. */
    let ofrecioAvisos = false;

    /** Avisos de apoyo (spec 015): que la nube sepa a qué celular avisarle. Nunca detiene la sincronización. */
    const celularAlDia = async () => {
      const resultado = await registrarDispositivo(rpcNube, usuarioId);
      await soltarPendiente(rpcNube, { anular: false }); // otro token que quedó de una sesión anterior
      if (resultado !== 'sin_permiso' || ofrecioAvisos || !dentro) return;
      const [quien] = await avisosQueRecibe(db, usuarioId);
      if (!quien) return;
      ofrecioAvisos = true;
      if ((await pedirAvisosApoyo(quien.nombre)) && dentro) await registrarDispositivo(rpcNube, usuarioId, { forzar: true });
    };

    const alTerminar = async (r: Resultado) => {
      if (r.estado === 'cancelada') return;
      setAvance(null);
      setSesionVencida(r.estado === 'sin_sesion');
      if (r.estado === 'sin_sesion') {
        // Para que el código que reciba se verifique de verdad y no se dé por confirmado.
        setAuthId(null);
        setCorreoSesion(null);
      }
      if (r.estado === 'bloqueada') {
        fijarDestinatario(null);
        await quitarTodo().catch(() => {});
        await guardarUsuarioActivo(null);
        setAuthId(usuarioId);
        setPacienteId(null);
        setContexto(null);
        irSinRegreso('/'); // sin cuenta en el celular: "continuar" le dice que está bloqueada
        return;
      }
      const antes = await contextoDeUsuario(db, usuarioId);
      for (const id of r.horariosDe) {
        const p = antes.pacientes.find((x) => x.pacienteId === id);
        const horas = (await tratamientoActual(db, usuarioId, id)).flatMap((t) => t.horas);
        if (!dentro) return;
        try {
          const faltaPedir = await actualizarRecordatorios(id, horas, p?.rol === 'paciente', () => dentro);
          // Sin esperar: la persona puede tardar en contestar, y ni la sincronización ni cerrar sesión deben detenerse.
          if (faltaPedir) void ofrecerRecordatorios(id, horas, () => dentro).catch(() => {});
        } catch {
          continue; // la siguiente vuelta lo intenta otra vez
        }
        if (!dentro) return;
        await recordatoriosAlDia(db, id);
      }
      if (!dentro) return;
      setContexto(antes);
      setPacienteId((actual) => antes.pacientes.find((p) => p.pacienteId === actual)?.pacienteId ?? antes.pacientes[0]?.pacienteId ?? null);
      setVersion((v) => v + 1);
      for (const p of r.retirados) {
        await quitarRecordatorios(p.pacienteId).catch(() => {});
        avisar(`Ya no acompaña a ${p.nombre}`, 'Sus datos se quitaron de este celular. Si es un error, pídale un código nuevo.');
      }
      if (r.retirados.length && !antes.pacientes.length) irSinRegreso('/unirse');
      if (r.estado === 'ok') void celularAlDia().catch(() => {});
    };

    const nuevo = crearMotor({
      ejecutar: async () => {
        const r = await sincronizar(db, nube, usuarioId, { seguir: () => dentro, avanzar: (a) => dentro && setAvance(a) });
        if (dentro) {
          alTerminarEnCurso.current = alTerminar(r);
          await alTerminarEnCurso.current;
        }
        return r;
      },
    });
    const dejarDeEscuchar = escucharCola(nuevo.pronto);
    const estadoApp = AppState.addEventListener('change', (e) => {
      if (e === 'active') void nuevo.ahora();
      else if (e === 'background') nuevo.pausar();
    });
    // El celular puede cambiar de token (Firebase lo renueva): se vuelve a registrar.
    const token = Platform.OS === 'web' ? { remove() {} } : Notifications.addPushTokenListener(() => {
      if (dentro) void registrarDispositivo(rpcNube, usuarioId, { forzar: true }).catch(() => {});
    });
    let habiaRed = false;
    const red = Network.addNetworkStateListener((e) => {
      const hay = !!(e.isInternetReachable ?? e.isConnected);
      if (hay && !habiaRed && AppState.currentState !== 'background') void nuevo.ahora();
      habiaRed = hay;
    });
    const cerrar = () => {
      dentro = false;
      nuevo.detener();
      dejarDeEscuchar();
      estadoApp.remove();
      red.remove();
      token.remove();
    };
    cerrarSincronizacion.current = cerrar;
    void nuevo.ahora();
    void Promise.resolve().then(() => dentro && setMotor(nuevo));
    return () => {
      cerrar();
      setMotor(null);
    };
  }, [db, usuarioId]);

  const acceso = contexto?.pacientes.find((p) => p.pacienteId === pacienteId) ?? null;

  const valor = useMemo<ValorSesion>(
    () => ({
      db, error, lista, contexto, acceso, version, authId, correoSesion, confirmarCorreo, activar, salir, refrescar, avance, sesionVencida,
      sincronizarAhora: motor?.ahora ?? null,
      elegirPaciente: setPacienteId,
    }),
    [db, error, lista, contexto, acceso, version, authId, correoSesion, confirmarCorreo, activar, salir, refrescar, avance, sesionVencida, motor],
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
