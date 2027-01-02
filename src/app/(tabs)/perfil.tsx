import { useEffect, useState } from 'react';
import { Pressable, Switch, Text, View } from 'react-native';
import { router } from 'expo-router';
import { Icono } from '@/components/Icono';
import { FilaSincronizacion } from '@/components/sincronizacion';
import { Boton, Pantalla, Secundario, Titulo } from '@/components/ui';
import { estadoConsentimiento, quitarRechazados, reintentarFallidos, registrarConsentimiento, resumenCola, telefonoPropio, tratamientoActual, ultimaAplicacion } from '@/data/repositorio';
import { telefonoLegible } from '@/features/off/telefono';
import { avisar, confirmar } from '@/lib/avisar';
import { actualizarRecordatorios, hayRecordatorios, notificacionesDisponibles, programarRecordatorios, quitarRecordatorios } from '@/notifications/recordatorios';
import { CONSENTIMIENTO_INVESTIGACION_ACTIVO } from '@/config/investigacion';
import { useRegistro } from '@/features/registro/borrador';
import { irSinRegreso } from '@/features/registro/navegar';
import { avisoAlSalir, estadoEnPerfil, preguntaAlQuitar } from '@/features/sincronizacion/texto';
import { useDatos, useSesion } from '@/session/Sesion';
import { colores, espacio, fuentes } from '@/theme';

function Fila({ titulo, detalle, onPress }: { titulo: string; detalle?: string; onPress: () => void }) {
  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      style={({ pressed }) => ({
        minHeight: 64, paddingVertical: 10, borderBottomWidth: 1, borderColor: colores.borde,
        flexDirection: 'row', alignItems: 'center', gap: 12, opacity: pressed ? 0.7 : 1,
      })}
    >
      <View style={{ flex: 1, gap: 2 }}>
        <Text style={{ fontFamily: fuentes.textoMedio, fontSize: 18, color: colores.texto }}>{titulo}</Text>
        {detalle && <Secundario style={{ fontSize: 15 }}>{detalle}</Secundario>}
      </View>
      <Icono nombre="adelante" tamano={20} color={colores.textoSecundario} />
    </Pressable>
  );
}

const ESPERA_AL_SALIR_MS = 5000;

export default function Perfil() {
  const { db, contexto, acceso, salir, refrescar, correoSesion, sincronizarAhora, sesionVencida } = useSesion();
  const { reiniciar } = useRegistro();
  const [enviando, setEnviando] = useState(false);
  const [saliendo, setSaliendo] = useState(false);
  const [recordatorios, setRecordatorios] = useState(false);
  const datos = useDatos(async (db, u, p) => ({
    consentimiento: await estadoConsentimiento(db, u),
    perfil: await ultimaAplicacion(db, u, p, 'perfil-inicial'),
    cola: await resumenCola(db),
    telefono: await telefonoPropio(db, u),
  }));
  const pacienteId = acceso?.pacienteId;
  useEffect(() => {
    if (pacienteId) hayRecordatorios(pacienteId).then(setRecordatorios, () => {});
  }, [pacienteId, datos]);
  if (!contexto || !acceso) return null;
  const esPaciente = acceso.rol === 'paciente';

  const activarRecordatorios = async () => {
    if (!db) return;
    if (!notificacionesDisponibles) {
      return avisar('Recordatorios', 'Los recordatorios funcionan en el celular. En la vista web solo se muestran las pantallas.');
    }
    const horas = (await tratamientoActual(db, contexto.usuarioId, acceso.pacienteId)).flatMap((t) => t.horas);
    const ok = await programarRecordatorios(acceso.pacienteId, horas, true);
    setRecordatorios(ok);
    avisar('Recordatorios', ok ? 'Listo: recibirá un aviso a cada hora de medicamento.' : 'Para recibir avisos, permita las notificaciones en la configuración del celular.');
  };

  const apagarRecordatorios = async () => {
    await quitarRecordatorios(acceso.pacienteId).catch(() => {});
    setRecordatorios(await hayRecordatorios(acceso.pacienteId).catch(() => true));
  };

  const enviarAhora = async () => {
    if (!db || enviando) return;
    if (sesionVencida) {
      reiniciar();
      return router.push('/registro/correo');
    }
    setEnviando(true);
    try {
      await reintentarFallidos(db);
      await sincronizarAhora?.();
    } finally {
      setEnviando(false);
      refrescar();
    }
  };

  const quitar = (cuantos: number) =>
    confirmar('Quitar de este celular', preguntaAlQuitar(cuantos), 'Quitar', async () => {
      if (!db) return;
      try {
        const { horariosDe } = await quitarRechazados(db, contexto.usuarioId);
        for (const id of horariosDe) {
          const horas = (await tratamientoActual(db, contexto.usuarioId, id)).flatMap((t) => t.horas);
          const suyo = contexto.pacientes.some((p) => p.pacienteId === id && p.rol === 'paciente');
          await actualizarRecordatorios(id, horas, suyo, () => true).catch(() => {});
        }
      } catch {
        avisar('No se pudo quitar', 'Intente de nuevo en un momento.');
      } finally {
        refrescar();
      }
    });

  const cerrarSesion = async () => {
    if (!db || saliendo) return;
    setSaliendo(true);
    try {
      // Un último intento de enviar lo que falte, sin hacer esperar a quien no tiene internet.
      if ((await resumenCola(db)).pendientes) await Promise.race([sincronizarAhora?.(), new Promise((listo) => setTimeout(listo, ESPERA_AL_SALIR_MS))]);
      const falta = avisoAlSalir(await resumenCola(db));
      confirmar(
        falta ? 'Faltan registros por enviar' : 'Cerrar sesión',
        falta ?? 'Sus datos quedan guardados en la nube y se quitan de este celular. Para volver a entrar necesitará su correo.',
        falta ? 'Salir de todos modos' : 'Cerrar sesión',
        async () => {
          setSaliendo(true); // sin buena señal, cerrar la sesión en la nube puede tardar
          await salir();
          irSinRegreso('/bienvenida');
        },
        falta ? 'Esperar' : 'Cancelar',
      );
    } finally {
      setSaliendo(false);
    }
  };

  return (
    <Pantalla>
      <View style={{ gap: 4, marginBottom: espacio.l }}>
        <Titulo>{contexto.nombre}</Titulo>
        <Secundario>
          {esPaciente ? 'Persona con Parkinson' : `${acceso.parentesco ?? 'Acompañante'} de ${acceso.nombre} · ${acceso.puedeRegistrar ? 'ver y registrar' : 'solo ver'}`}
        </Secundario>
      </View>

      <View style={{ borderTopWidth: 1, borderColor: colores.borde }}>
        {datos && <FilaSincronizacion estado={estadoEnPerfil(datos.cola, sesionVencida, new Date())} ocupado={enviando} onPress={enviarAhora} />}
        {!!datos?.cola.fallidos && !enviando && (
          <View style={{ paddingVertical: 10, borderBottomWidth: 1, borderColor: colores.borde }}>
            <Boton texto="Quitar de este celular" variante="contorno" onPress={() => quitar(datos.cola.fallidos)} />
          </View>
        )}
        <Fila titulo="Acompañantes" detalle={esPaciente ? 'Quién le ayuda con su seguimiento' : `Quién acompaña a ${acceso.nombre}`} onPress={() => router.push('/acompanantes')} />
        {esPaciente && (
          <Fila
            titulo="Su teléfono"
            detalle={datos?.telefono ? telefonoLegible(datos.telefono) : 'Para que sus acompañantes le puedan llamar'}
            onPress={() => router.push('/telefono')}
          />
        )}
        <Fila
          titulo="Conocerle mejor"
          detalle={datos?.perfil ? 'Cuestionario inicial contestado' : 'Cuestionario inicial pendiente'}
          onPress={() => (acceso.puedeRegistrar ? router.push('/cuestionario/perfil-inicial') : avisar('Conocerle mejor', 'Solo quien puede registrar contesta este cuestionario.'))}
        />
        <View style={{ minHeight: 64, paddingVertical: 10, borderBottomWidth: 1, borderColor: colores.borde, flexDirection: 'row', alignItems: 'center', gap: 12 }}>
          <View style={{ flex: 1, gap: 2 }}>
            <Text style={{ fontFamily: fuentes.textoMedio, fontSize: 18, color: colores.texto }}>Recordatorios de medicamento</Text>
            <Secundario style={{ fontSize: 15 }}>Sin mostrar el nombre del medicamento</Secundario>
          </View>
          <Switch
            accessibilityLabel="Recordatorios de medicamento"
            value={recordatorios}
            onValueChange={(v) => (v ? activarRecordatorios() : apagarRecordatorios())}
            trackColor={{ true: colores.coralTexto, false: '#A8A29A' }}
            thumbColor={colores.blanco}
              {...({ activeThumbColor: colores.blanco } as object)}
          />
        </View>
        <Fila titulo="Si los recordatorios no suenan…" detalle="Pasos para su celular y una prueba" onPress={() => router.push('/recordatorios')} />
        {/* Apagado hasta el texto aprobado de la fase B del 013 (src/config/investigacion.ts). */}
        {CONSENTIMIENTO_INVESTIGACION_ACTIVO && (
        <View style={{ minHeight: 64, paddingVertical: 10, borderBottomWidth: 1, borderColor: colores.borde, flexDirection: 'row', alignItems: 'center', gap: 12 }}>
          <View style={{ flex: 1, gap: 2 }}>
            <Text style={{ fontFamily: fuentes.textoMedio, fontSize: 18, color: colores.texto }}>Participar en investigación</Text>
            <Secundario style={{ fontSize: 15 }}>
              {esPaciente ? 'Donar datos sin nombre; puede cambiarlo cuando quiera' : `Lo decide ${acceso.nombre}`}
            </Secundario>
          </View>
          {esPaciente && (
            <Switch
              accessibilityLabel="Participar en investigación"
              value={!!datos?.consentimiento.investigacion}
              onValueChange={async (v) => {
                if (!db) return;
                await registrarConsentimiento(db, contexto.usuarioId, acceso.pacienteId, 'investigacion', v);
                refrescar();
              }}
              trackColor={{ true: colores.coralTexto, false: '#A8A29A' }}
              thumbColor={colores.blanco}
              {...({ activeThumbColor: colores.blanco } as object)}
            />
          )}
        </View>
        )}
        <Fila titulo="Acerca de" detalle="Versión, responsable de los datos y privacidad" onPress={() => router.push('/acerca')} />
      </View>

      <View style={{ marginTop: espacio.xl, borderTopWidth: 1, borderColor: colores.borde }}>
        {!esPaciente && <Fila titulo="Acompañar a alguien más" detalle="Con el código que le compartan" onPress={() => router.push('/unirse')} />}
        <Fila
          titulo="Cerrar sesión"
          detalle={saliendo ? 'Un momento, por favor…' : correoSesion ?? 'Salir en este celular'}
          onPress={cerrarSesion}
        />
      </View>
    </Pantalla>
  );
}
