import { View } from 'react-native';
import { router } from 'expo-router';
import { Tulipan } from '@/components/Icono';
import { Boton, Cuerpo, Pantalla, Subtitulo, Titulo } from '@/components/ui';
import { NOMBRE_APP, SUBTITULO_APP } from '@/config/identidad';
import { useRegistro } from '@/features/registro/borrador';
import { colores, espacio } from '@/theme';

export default function Bienvenida() {
  const { reiniciar } = useRegistro();
  return (
    <Pantalla desplazable={false} sinPestanas>
      <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', gap: 20 }}>
        <Tulipan tamano={72} />
        <View style={{ gap: espacio.xs }}>
          <Titulo style={{ textAlign: 'center', fontSize: 34 }}>{NOMBRE_APP}</Titulo>
          <Subtitulo style={{ textAlign: 'center' }}>{SUBTITULO_APP}</Subtitulo>
        </View>
        <Cuerpo style={{ textAlign: 'center', maxWidth: 290, color: colores.textoSecundario }}>
          Sus medicamentos, sus citas y cómo se siente, en un solo lugar.
        </Cuerpo>
      </View>
      <View style={{ gap: espacio.s }}>
        <Boton texto="Empezar" onPress={() => { reiniciar(); router.push('/registro/rol'); }} />
        <Boton texto="Ya tengo cuenta" variante="contorno" onPress={() => { reiniciar(); router.push('/registro/correo'); }} />
      </View>
    </Pantalla>
  );
}
