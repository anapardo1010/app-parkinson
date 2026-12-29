import { useEffect, useRef, useState } from 'react';
import { Animated, Easing, Platform, Pressable, Text, View } from 'react-native';
import { router } from 'expo-router';
import { setAudioModeAsync, useAudioPlayer } from 'expo-audio';
import { EncabezadoCalma } from '@/components/calma';
import { Boton, Pantalla, Secundario } from '@/components/ui';
import { uriDeSonido } from '@/features/calma/reproductor';
import { SONIDOS, TipoSonido } from '@/features/calma/sonido';
import { colores, espacio, fuentes, radio, TOQUE_MINIMO } from '@/theme';

/**
 * Sonidos tranquilos (spec 010). El sonido lo genera el celular y se repite sin cortes.
 * Junto a él, una imagen que se mueve despacio. Se detiene al salir de la pantalla.
 */

const PALETA: Record<TipoSonido, [string, string, string]> = {
  lluvia: [colores.bordeFuerte, colores.textoSecundario, colores.segmento],
  olas: [colores.texto, colores.azulProfundo, colores.textoSecundario],
  acordes: [colores.naranja, colores.coral, colores.naranjaTenue],
};

export default function Sonidos() {
  const reproductor = useAudioPlayer(null);
  const [tipo, setTipo] = useState<TipoSonido | null>(null);
  const [estado, setEstado] = useState<'quieto' | 'preparando' | 'sonando' | 'pausa' | 'error'>('quieto');
  const pedido = useRef(0);

  useEffect(() => {
    setAudioModeAsync({ playsInSilentMode: true, shouldPlayInBackground: false, interruptionMode: 'duckOthers' }).catch(() => {});
  }, []);

  const elegir = (t: TipoSonido) => {
    if (t === tipo && (estado === 'sonando' || estado === 'preparando')) return;
    if (t === tipo && estado === 'pausa') return continuar();
    const mio = ++pedido.current;
    reproductor.pause();
    setTipo(t);
    setEstado('preparando');
    // Deja que se pinte "Preparando" antes de calcular el sonido.
    setTimeout(async () => {
      try {
        const uri = await uriDeSonido(t);
        if (mio !== pedido.current) return;
        reproductor.replace({ uri });
        reproductor.loop = true;
        reproductor.volume = 0.8;
        reproductor.play();
        setEstado('sonando');
      } catch {
        if (mio === pedido.current) setEstado('error');
      }
    }, 30);
  };

  const pausar = () => {
    reproductor.pause();
    setEstado('pausa');
  };

  const continuar = () => {
    reproductor.play();
    setEstado('sonando');
  };

  const actual = SONIDOS.find((s) => s.tipo === tipo);

  return (
    <Pantalla sinPestanas>
      <EncabezadoCalma titulo="Sonidos tranquilos" detalle="Elija un sonido. Puede cerrar los ojos o mirar la imagen." />

      <Escena tipo={tipo ?? 'acordes'} moviendo={estado === 'sonando'} />

      <Text
        accessibilityLiveRegion="polite"
        style={{ fontFamily: fuentes.textoMedio, fontSize: 18, color: colores.texto, textAlign: 'center', marginVertical: espacio.m, minHeight: 26 }}
      >
        {estado === 'preparando'
          ? 'Preparando el sonido…'
          : estado === 'sonando'
            ? `Sonando: ${actual?.titulo}`
            : estado === 'pausa'
              ? `En pausa: ${actual?.titulo}`
              : estado === 'error'
                ? 'No se pudo reproducir. Intente de nuevo.'
                : 'Toque un sonido para empezar.'}
      </Text>

      <View style={{ gap: 10 }}>
        {SONIDOS.map((s) => {
          const activo = s.tipo === tipo && estado !== 'error';
          return (
            <Pressable
              key={s.tipo}
              accessibilityRole="button"
              accessibilityState={{ selected: activo }}
              accessibilityLabel={`${s.titulo}. ${s.detalle}`}
              onPress={() => elegir(s.tipo)}
              style={({ pressed }) => ({
                minHeight: TOQUE_MINIMO + 16, borderRadius: radio.tarjeta, paddingHorizontal: espacio.m, paddingVertical: 10,
                borderWidth: activo ? 2.5 : 1.5, borderColor: activo ? colores.texto : colores.bordeFuerte,
                backgroundColor: pressed ? colores.segmento : colores.superficie, justifyContent: 'center', gap: 2,
              })}
            >
              <Text style={{ fontFamily: fuentes.textoFuerte, fontSize: 18, color: colores.texto }}>{activo ? `✓ ${s.titulo}` : s.titulo}</Text>
              <Secundario style={{ fontSize: 16 }}>{s.detalle}</Secundario>
            </Pressable>
          );
        })}
      </View>

      <View style={{ marginTop: 'auto', paddingTop: espacio.l, gap: 8 }}>
        {estado === 'sonando' && <Boton texto="Pausar" icono="pausa" onPress={pausar} />}
        {estado === 'pausa' && <Boton texto="Continuar" icono="play" onPress={continuar} />}
        <Boton
          texto="Terminar"
          variante="contorno"
          onPress={() => {
            reproductor.pause();
            router.back();
          }}
        />
      </View>
    </Pantalla>
  );
}

/** Tres manchas de color que flotan muy despacio. Solo decorativo: se oculta al lector de pantalla. */
function Escena({ tipo, moviendo }: { tipo: TipoSonido; moviendo: boolean }) {
  const t = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    if (!moviendo) return;
    const animacion = Animated.loop(
      Animated.sequence([
        Animated.timing(t, { toValue: 1, duration: 9000, easing: Easing.inOut(Easing.sin), useNativeDriver: Platform.OS !== 'web' }),
        Animated.timing(t, { toValue: 0, duration: 9000, easing: Easing.inOut(Easing.sin), useNativeDriver: Platform.OS !== 'web' }),
      ]),
    );
    animacion.start();
    return () => animacion.stop();
  }, [moviendo, t]);

  const [a, b, c] = PALETA[tipo];
  const mover = (dx: number, dy: number, escala: number) => ({
    transform: [
      { translateX: t.interpolate({ inputRange: [0, 1], outputRange: [-dx, dx] }) },
      { translateY: t.interpolate({ inputRange: [0, 1], outputRange: [dy, -dy] }) },
      { scale: t.interpolate({ inputRange: [0, 1], outputRange: [1, escala] }) },
    ],
  });
  const mancha = (color: string, tam: number, x: number, y: number, opacidad: number) => ({
    position: 'absolute' as const, width: tam, height: tam, borderRadius: tam / 2, left: x, top: y, backgroundColor: color, opacity: opacidad,
  });

  return (
    <View
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      style={{ height: 220, borderRadius: radio.tarjeta, overflow: 'hidden', backgroundColor: colores.fondoAlterno }}
    >
      <Animated.View style={[mancha(a, 200, -30, 20, 0.35), mover(30, 12, 1.15)]} />
      <Animated.View style={[mancha(b, 160, 140, 70, 0.25), mover(-24, 18, 0.9)]} />
      <Animated.View style={[mancha(c, 240, 60, -90, 0.4), mover(18, -10, 1.1)]} />
    </View>
  );
}
