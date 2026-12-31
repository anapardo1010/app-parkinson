import { View } from 'react-native';
import { router } from 'expo-router';
import { Cuerpo, Enlace, Pantalla, Titulo } from '@/components/ui';
import { OpcionGrande } from '@/components/registro';
import { useRegistro } from '@/features/registro/borrador';
import { useSesion } from '@/session/Sesion';
import { colores, espacio } from '@/theme';

/** Paso 2 del registro: quién va a usar la app. */
export default function Rol() {
  const { authId } = useSesion();
  const { cambiar } = useRegistro();

  const elegir = (rol: 'paciente' | 'acompanante') => {
    cambiar({ rol });
    // Si ya confirmó su correo (volvió a abrir la app a medio registro), sigue con el aviso.
    router.push(authId ? '/consentimiento' : '/registro/correo');
  };

  return (
    <Pantalla sinPestanas>
      <Enlace texto="Atrás" icono="atras" onPress={() => (router.canGoBack() ? router.back() : router.replace('/bienvenida'))} />
      <View style={{ gap: 10, marginTop: espacio.l, marginBottom: espacio.xl }}>
        <Titulo>¿Quién va a usar la app?</Titulo>
        <Cuerpo style={{ color: colores.textoSecundario }}>Elija una opción. Cada persona usa su propia cuenta.</Cuerpo>
      </View>
      <View style={{ gap: espacio.m }}>
        <OpcionGrande titulo="Tengo Parkinson" detalle="Llevo mi propio seguimiento" icono="perfil" onPress={() => elegir('paciente')} />
        <OpcionGrande titulo="Acompaño a alguien" detalle="Ayudo a un familiar o a una persona que cuido" icono="hoy" onPress={() => elegir('acompanante')} />
      </View>
    </Pantalla>
  );
}
