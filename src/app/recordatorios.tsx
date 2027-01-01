import { useCallback, useEffect, useState } from 'react';
import { AppState, Linking, Text, View } from 'react-native';
import { router } from 'expo-router';
import { Icono } from '@/components/Icono';
import { Boton, Cuerpo, Enlace, Pantalla, Secundario, Subtitulo, Titulo } from '@/components/ui';
import { tratamientoActual } from '@/data/repositorio';
import { avisar } from '@/lib/avisar';
import { EstadoAvisos, estadoAvisos, pedirAvisos, pedirPuntualidad } from '@/notifications/permisos';
import { hayRecordatorios, MINUTOS_PRUEBA, notificacionesDisponibles, programarPrueba, programarRecordatorios } from '@/notifications/recordatorios';
import { useSesion } from '@/session/Sesion';
import { colores, espacio, fuentes } from '@/theme';

/**
 * "Si los recordatorios no suenan…" (spec 018a): revisa los permisos, ofrece una prueba y da los pasos para quitar el
 * ahorro de batería. Los nombres de los menús cambian un poco entre modelos.
 */

const MARCAS: { nombre: string; pasos: string[] }[] = [
  {
    nombre: 'Samsung',
    pasos: [
      'Abra Ajustes y toque "Batería".',
      'Toque "Límites de uso en segundo plano".',
      'Toque la lista de aplicaciones que nunca se suspenden.',
      'Agregue Tulipán.',
    ],
  },
  {
    nombre: 'Xiaomi, Redmi o Poco',
    pasos: [
      'Abra Ajustes y busque Tulipán en la lista de aplicaciones.',
      'Active "Inicio automático".',
      'Toque "Ahorro de batería".',
      'Elija "Sin restricciones".',
    ],
  },
  {
    nombre: 'Motorola y otras marcas',
    pasos: [
      'Abra Ajustes y busque Tulipán en la lista de aplicaciones.',
      'Toque "Batería" o "Uso de batería".',
      'Elija "Sin restricciones".',
    ],
  },
];

function Estado({ bien, titulo, detalle }: { bien: boolean; titulo: string; detalle: string }) {
  return (
    <View accessible style={{ flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 64, paddingVertical: 10, borderBottomWidth: 1, borderColor: colores.borde }}>
      <Icono nombre={bien ? 'check' : 'equis'} tamano={24} color={bien ? colores.verdeTexto : colores.coralTexto} grosor={2.2} />
      <View style={{ flex: 1, gap: 2 }}>
        <Text style={{ fontFamily: fuentes.textoMedio, fontSize: 18, color: colores.texto }}>{titulo}</Text>
        <Secundario>{detalle}</Secundario>
      </View>
    </View>
  );
}

export default function AyudaRecordatorios() {
  const { db, contexto, acceso } = useSesion();
  const [estado, setEstado] = useState<EstadoAvisos | null>(null);
  /** Hay medicamentos con hora, pero ningún recordatorio en este celular. Nulo mientras no se sabe. */
  const [sinProgramar, setSinProgramar] = useState<boolean | null>(null);
  const [ocupado, setOcupado] = useState(false);

  const revisar = useCallback(async () => {
    if (!notificacionesDisponibles) return;
    setEstado(await estadoAvisos());
    if (!db || !contexto || !acceso) return;
    const tratamiento = await tratamientoActual(db, contexto.usuarioId, acceso.pacienteId);
    setSinProgramar(tratamiento.some((t) => t.horas.length) && !(await hayRecordatorios(acceso.pacienteId)));
  }, [db, contexto, acceso]);

  // Al volver de los ajustes del celular, los permisos pueden haber cambiado.
  useEffect(() => {
    const mirar = () => void revisar().catch(() => {});
    mirar();
    const sub = AppState.addEventListener('change', (e) => e === 'active' && mirar());
    return () => sub.remove();
  }, [revisar]);

  const enCelular = (tarea: () => Promise<void>) => async () => {
    if (!notificacionesDisponibles) return avisar('Recordatorios', 'Los recordatorios funcionan en el celular, no en la vista web.');
    if (ocupado) return;
    setOcupado(true);
    try {
      await tarea();
    } catch {
      avisar('Recordatorios', 'No se pudo. Intente de nuevo en un momento.');
    } finally {
      setOcupado(false);
      await revisar().catch(() => {});
    }
  };

  const reprogramar = async () => {
    if (!db || !contexto || !acceso) return;
    const horas = (await tratamientoActual(db, contexto.usuarioId, acceso.pacienteId)).flatMap((t) => t.horas);
    await programarRecordatorios(acceso.pacienteId, horas);
  };

  const permitir = enCelular(async () => {
    if (await pedirAvisos()) await reprogramar();
    else if (!(await estadoAvisos()).puedePreguntar) await Linking.openSettings();
  });
  const aTiempo = enCelular(async () => {
    if (await pedirPuntualidad()) await reprogramar();
  });
  const probar = enCelular(async () => {
    if (await programarPrueba()) avisar('Prueba lista', `En ${MINUTOS_PRUEBA} minutos sonará un recordatorio. Bloquee su celular y espere.`);
    else avisar('Recordatorios', 'Para recibir avisos, permita las notificaciones de Tulipán.');
  });

  return (
    <Pantalla sinPestanas>
      <Enlace texto="Perfil" icono="atras" onPress={() => (router.canGoBack() ? router.back() : router.replace('/perfil'))} />
      <View style={{ gap: 8, marginTop: espacio.s, marginBottom: espacio.l }}>
        <Titulo>Si los recordatorios no suenan</Titulo>
        <Cuerpo>Algunos celulares retrasan o callan los avisos para ahorrar batería. Estos pasos ayudan.</Cuerpo>
      </View>

      {estado && (
        <View style={{ borderTopWidth: 1, borderColor: colores.borde, marginBottom: espacio.l }}>
          <Estado
            bien={estado.avisos}
            titulo={estado.avisos ? 'Los avisos están permitidos' : 'Los avisos no están permitidos'}
            detalle={estado.avisos ? 'Su celular puede mostrar los recordatorios.' : 'Sin este permiso no sonará ningún recordatorio.'}
          />
          {!estado.avisos && <View style={{ paddingVertical: espacio.m }}><Boton texto="Permitir avisos" onPress={permitir} deshabilitado={ocupado} /></View>}
          {estado.avisos && sinProgramar && (
            <>
              <Estado bien={false} titulo="Los recordatorios están apagados" detalle="Hay medicamentos con hora, pero este celular no le avisará." />
              <View style={{ paddingVertical: espacio.m }}><Boton texto="Activar recordatorios" onPress={enCelular(reprogramar)} deshabilitado={ocupado} /></View>
            </>
          )}
          <Estado
            bien={estado.aTiempo}
            titulo={estado.aTiempo ? 'Suenan a su hora' : 'Pueden sonar tarde'}
            detalle={estado.aTiempo ? 'Tulipán puede usar las alarmas del celular.' : 'Falta permitir las alarmas para Tulipán.'}
          />
          {!estado.aTiempo && <View style={{ paddingVertical: espacio.m }}><Boton texto="Permitir alarmas" onPress={aTiempo} deshabilitado={ocupado} /></View>}
        </View>
      )}

      <View style={{ gap: 12 }}>
        <Subtitulo>Haga una prueba</Subtitulo>
        <Cuerpo>{`Le enviaremos un recordatorio en ${MINUTOS_PRUEBA} minutos. Revise que el volumen esté alto.`}</Cuerpo>
        <Boton texto="Probar un recordatorio" variante="contorno" onPress={probar} deshabilitado={ocupado} />
      </View>

      <View style={{ gap: espacio.l, marginTop: espacio.xl }}>
        <View style={{ gap: 8 }}>
          <Subtitulo>Quite el ahorro de batería</Subtitulo>
          <Cuerpo>Busque la marca de su celular. Los nombres pueden cambiar un poco. Si lo necesita, pida ayuda a un familiar.</Cuerpo>
        </View>
        {MARCAS.map((m) => (
          <View key={m.nombre} style={{ gap: 6 }}>
            <Text accessibilityRole="header" style={{ fontFamily: fuentes.textoMedio, fontSize: 18, color: colores.texto }}>{m.nombre}</Text>
            {m.pasos.map((p, i) => <Cuerpo key={p}>{`${i + 1}. ${p}`}</Cuerpo>)}
          </View>
        ))}
        <Boton texto="Abrir ajustes de Tulipán" variante="contorno" onPress={enCelular(() => Linking.openSettings())} />
      </View>
    </Pantalla>
  );
}
