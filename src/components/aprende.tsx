import { Image, Linking, Pressable, Text, View } from 'react-native';
import type { Episodio, Fuente } from '@/data/repositorio';
import { canalDe } from '@/features/aprende/feed';
import { avisar } from '@/lib/avisar';
import { aFecha, fechaConAnio } from '@/lib/fechas';
import { colores, espacio, fuentes, radio } from '@/theme';
import { Icono } from './Icono';
import { Boton, Cuerpo, Secundario, Subtitulo } from './ui';

/** Piezas de Aprende (spec 020). Todo se abre fuera de la app: un reproductor incrustado traería cookies y rastreo. */

/** YouTube se abre en su app; si no está, en el navegador. Si nada lo puede abrir, se muestra el enlace. */
const abrir = (enlace: string, titulo: string) => {
  Linking.openURL(enlace).catch(() => avisar(titulo, enlace));
};

export function TarjetaFuente({ fuente: f }: { fuente: Fuente }) {
  const { enlace } = f;
  const texto = canalDe(enlace) ? 'Ver el canal' : 'Ver el sitio';
  return (
    <View style={{ gap: espacio.s }}>
      <View style={{ borderWidth: 1, borderColor: colores.borde, borderRadius: radio.tarjeta, backgroundColor: colores.superficie, padding: espacio.m, gap: 12 }}>
        <Subtitulo accessibilityRole="header">{f.titulo}</Subtitulo>
        {f.resumen && <Cuerpo>{f.resumen}</Cuerpo>}
        {enlace && <Boton texto={texto} icono={canalDe(enlace) ? 'play' : 'sitio'} etiquetaAccesible={`${texto}: ${f.titulo}`} onPress={() => abrir(enlace, f.titulo)} />}
      </View>
      <Secundario>Contenido informativo. No sustituye a su médico.</Secundario>
    </View>
  );
}

function FilaEpisodio({ episodio: e }: { episodio: Episodio }) {
  const fecha = fechaConAnio(aFecha(e.publicado_en));
  return (
    <Pressable
      accessibilityRole="link"
      accessibilityLabel={`${e.titulo}. ${fecha}. Se abre en YouTube.`}
      onPress={() => abrir(e.enlace, e.titulo)}
      style={({ pressed }) => [
        { minHeight: 96, paddingVertical: 14, borderTopWidth: 1, borderColor: colores.borde, flexDirection: 'row', gap: 14 }, pressed && { opacity: 0.7 },
      ]}
    >
      <View style={{ width: 120, height: 68, borderRadius: 10, overflow: 'hidden', backgroundColor: colores.naranjaTenue, alignItems: 'center', justifyContent: 'center' }}>
        {e.imagen
          ? <Image source={{ uri: e.imagen }} resizeMode="cover" accessible={false} style={{ width: 120, height: 68 }} />
          : <Icono nombre="play" tamano={26} color={colores.naranja} />}
      </View>
      <View style={{ flex: 1, gap: 4 }}>
        <Text style={{ fontFamily: fuentes.textoMedio, fontSize: 18, lineHeight: 25, color: colores.texto }}>{e.titulo}</Text>
        <Secundario>{fecha}</Secundario>
      </View>
    </Pressable>
  );
}

/** Lista guardada en el celular. `varias`: hay más fuentes, así que el título dice de cuál es. */
export function Episodios({ fuente: f, buscando, varias }: { fuente: Fuente; buscando: boolean; varias: boolean }) {
  const { enlace } = f;
  if (!enlace || !canalDe(enlace)) return null;
  return (
    <View style={{ marginTop: espacio.xl, gap: espacio.s }}>
      <Subtitulo accessibilityRole="header">{varias ? `Episodios recientes de ${f.titulo}` : 'Episodios recientes'}</Subtitulo>
      {f.actualizado && <Secundario>Actualizado el {fechaConAnio(aFecha(f.actualizado))}</Secundario>}
      {f.episodios.length ? (
        <>
          <View style={{ marginTop: espacio.s }}>{f.episodios.map((e) => <FilaEpisodio key={e.id} episodio={e} />)}</View>
          <Boton variante="contorno" texto="Ver todos en YouTube" onPress={() => abrir(enlace, f.titulo)} />
        </>
      ) : (
        <View accessibilityLiveRegion="polite">
          <Cuerpo>{buscando ? 'Buscando los episodios…' : 'Conéctese a internet para ver los episodios.'}</Cuerpo>
        </View>
      )}
    </View>
  );
}
