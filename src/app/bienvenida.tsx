import { View } from 'react-native';
import { router } from 'expo-router';
import { Tulipan } from '@/components/Icono';
import { Boton, Cuerpo, Enlace, Pantalla, Secundario, Subtitulo, Titulo } from '@/components/ui';
import { NOMBRE_APP, SUBTITULO_APP } from '@/config/identidad';
import { colores, espacio } from '@/theme';

export default function Bienvenida() {
  return (
    <Pantalla desplazable={false} sinPestanas>
      <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', gap: 20 }}>
        <Tulipan tamano={72} />
        <View style={{ gap: espacio.xs }}>
          <Titulo style={{ textAlign: 'center', fontSize: 34 }}>{NOMBRE_APP}</Titulo>
          <Subtitulo style={{ textAlign: 'center' }}>{SUBTITULO_APP}</Subtitulo>
        </View>
        <Cuerpo style={{ textAlign: 'center', maxWidth: 290, color: colores.textoSecundario }}>
          Le acompañamos en el seguimiento de su día a día.
        </Cuerpo>
      </View>
      <View style={{ gap: espacio.s }}>
        <Boton texto="Comenzar" onPress={() => router.push('/entrar')} />
        <View style={{ alignItems: 'center' }}>
          <Enlace texto="Tengo un código de acompañante" onPress={() => router.push('/unirse')} />
        </View>
        <Secundario style={{ textAlign: 'center' }}>Versión de demostración con datos ficticios</Secundario>
      </View>
    </Pantalla>
  );
}
