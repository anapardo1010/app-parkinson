import { useEffect, useRef } from 'react';
import { ActivityIndicator, Platform, Text, View } from 'react-native';
import { Stack, router } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import * as SplashScreen from 'expo-splash-screen';
import * as Notifications from 'expo-notifications';
import { useFonts, Fraunces_500Medium, Fraunces_600SemiBold } from '@expo-google-fonts/fraunces';
import { Inter_300Light, Inter_400Regular, Inter_500Medium, Inter_600SemiBold } from '@expo-google-fonts/inter';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { ProveedorRegistro } from '@/features/registro/borrador';
import { ProveedorSesion, useSesion } from '@/session/Sesion';
import { colores, fuentes } from '@/theme';
import { avisar } from '@/lib/avisar';
import { configurarNotificaciones } from '@/notifications/recordatorios';
import { atenderRespuesta } from '@/notifications/respuesta';

SplashScreen.preventAutoHideAsync().catch(() => {});

/**
 * Atiende lo que la persona tocó en una notificación. Si la app estaba cerrada, la respuesta espera aquí hasta que la
 * base esté abierta y se sepa quién entró (spec 018a).
 */
function RespuestaNotificacion() {
  const { db, lista, contexto, refrescar } = useSesion();
  const respuesta = Notifications.useLastNotificationResponse();
  const atendida = useRef('');

  useEffect(() => {
    if (!respuesta || !db || !lista) return;
    Notifications.clearLastNotificationResponse();
    // Al abrir la app, la misma respuesta puede llegar dos veces: guardada y como evento.
    const clave = `${respuesta.notification.request.identifier} ${respuesta.notification.date} ${respuesta.actionIdentifier}`;
    if (atendida.current === clave) return;
    atendida.current = clave;
    atenderRespuesta(db, contexto, respuesta)
      .then((r) => {
        if (r === 'nada') return;
        if (r === 'registrada') refrescar();
        router.navigate('/hoy');
        if (r === 'sin_dosis') avisar('No se registró', 'No encontramos esa dosis. Revise la pantalla Hoy.');
        if (r === 'pospuesta') avisar('Recordatorio', 'Le recordaremos otra vez en 15 minutos.');
      })
      .catch(() => avisar('No se pudo guardar', 'Registre su medicamento en la pantalla Hoy.'));
  }, [respuesta, db, lista, contexto, refrescar]);

  return null;
}

function Contenido() {
  const { db, error } = useSesion();

  useEffect(() => {
    configurarNotificaciones().catch(() => {});
  }, []);

  if (error) {
    return (
      <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', padding: 24, backgroundColor: colores.fondo }}>
        <Text style={{ fontFamily: fuentes.textoMedio, fontSize: 18, color: colores.texto, textAlign: 'center' }}>
          No se pudo abrir la base de datos local.{'\n'}
          {error}
        </Text>
      </View>
    );
  }
  if (!db) {
    return (
      <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: colores.fondo }}>
        <ActivityIndicator color={colores.coralBoton} size="large" />
      </View>
    );
  }
  return (
    <>
      <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: colores.fondo } }}>
        <Stack.Screen name="dosis/[id]" options={{ presentation: 'modal' }} />
      </Stack>
      {Platform.OS !== 'web' && <RespuestaNotificacion />}
    </>
  );
}

export default function Raiz() {
  const [fuentesListas] = useFonts({
    Fraunces_500Medium,
    Fraunces_600SemiBold,
    Inter_300Light,
    Inter_400Regular,
    Inter_500Medium,
    Inter_600SemiBold,
  });

  useEffect(() => {
    if (fuentesListas) SplashScreen.hideAsync().catch(() => {});
  }, [fuentesListas]);

  if (!fuentesListas) return null;

  return (
    <SafeAreaProvider>
      <ProveedorSesion>
        <ProveedorRegistro>
          <StatusBar style="dark" />
          <Contenido />
        </ProveedorRegistro>
      </ProveedorSesion>
    </SafeAreaProvider>
  );
}
