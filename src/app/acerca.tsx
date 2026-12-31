import { View } from 'react-native';
import { router } from 'expo-router';
import Constants from 'expo-constants';
import { Tulipan } from '@/components/Icono';
import { Boton, Cuerpo, Enlace, Pantalla, Secundario, Subtitulo, Titulo } from '@/components/ui';
import { NOMBRE_APP, RESPONSABLE_DATOS, SUBTITULO_APP, textoVersion } from '@/config/identidad';
import { avisar } from '@/lib/avisar';
import { colores, espacio } from '@/theme';

function Dato({ titulo, valor, nota }: { titulo: string; valor: string; nota?: string }) {
  return (
    <View style={{ paddingVertical: espacio.m, borderBottomWidth: 1, borderColor: colores.borde, gap: 2 }}>
      <Secundario>{titulo}</Secundario>
      <Cuerpo>{valor}</Cuerpo>
      {nota && <Secundario>{nota}</Secundario>}
    </View>
  );
}

export default function AcercaDe() {
  return (
    <Pantalla sinPestanas>
      <Enlace texto="Perfil" icono="atras" onPress={() => (router.canGoBack() ? router.back() : router.replace('/perfil'))} />
      <View style={{ alignItems: 'center', gap: espacio.s, marginVertical: espacio.l }}>
        <Tulipan tamano={72} />
        <Titulo>{NOMBRE_APP}</Titulo>
        <Subtitulo>{SUBTITULO_APP}</Subtitulo>
      </View>
      <View style={{ borderTopWidth: 1, borderColor: colores.borde, marginBottom: espacio.l }}>
        <Dato titulo="Versión" valor={textoVersion(Constants.expoConfig?.version)} />
        <Dato titulo="Responsable de los datos" valor={RESPONSABLE_DATOS} nota="Provisional: pendiente de revisión legal" />
      </View>
      {/* El documento llega en el spec 013; entonces este botón debe abrirlo. */}
      <Boton
        texto="Aviso de privacidad"
        variante="contorno"
        icono="documento"
        onPress={() => avisar('Aviso de privacidad', 'Estamos preparando este documento. Pronto podrá leerlo aquí.')}
      />
    </Pantalla>
  );
}
