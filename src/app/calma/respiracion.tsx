import { useEffect, useRef, useState } from 'react';
import { Animated, Easing, Platform, Pressable, Text, View } from 'react-native';
import { router } from 'expo-router';
import { Icono } from '@/components/Icono';
import { Boton, Enlace, Pantalla, Secundario, Titulo } from '@/components/ui';
import { useSonidoDeFondo } from '@/features/calma/useSonidoDeFondo';
import { colores, espacio, fuentes, radio, TOQUE_MINIMO } from '@/theme';

/**
 * Respiración guiada (spec 009). El círculo crece al inhalar y se encoge al exhalar.
 * La fase también se dice con texto, para quien no pueda seguir el movimiento.
 * Tiempos de EJEMPLO (4 s y 6 s): los puede ajustar el psicólogo.
 * De fondo suenan los acordes suaves de "Sonidos tranquilos"; la bocina los activa o desactiva (spec 010).
 */

const FASES = [
  { nombre: 'Inhale', detalle: 'Por la nariz, despacio', segundos: 4, escala: 1 },
  { nombre: 'Exhale', detalle: 'Por la boca, sin prisa', segundos: 6, escala: 0.55 },
] as const;

const CICLOS = 6;

export default function Respiracion() {
  const [fase, setFase] = useState(0);
  const [ciclo, setCiclo] = useState(1);
  const [terminado, setTerminado] = useState(false);
  const escala = useRef(new Animated.Value(0.55)).current;
  const [musica, setMusica] = useState(true);
  const { error } = useSonidoDeFondo('acordes', musica);

  useEffect(() => {
    if (terminado) return;
    const actual = FASES[fase];
    const animacion = Animated.timing(escala, {
      toValue: actual.escala,
      duration: actual.segundos * 1000,
      easing: Easing.inOut(Easing.ease),
      useNativeDriver: Platform.OS !== 'web',
    });
    animacion.start();
    const t = setTimeout(() => {
      if (fase === FASES.length - 1) {
        if (ciclo >= CICLOS) return setTerminado(true);
        setCiclo((c) => c + 1);
      }
      setFase((f) => (f + 1) % FASES.length);
    }, actual.segundos * 1000);
    return () => {
      clearTimeout(t);
      animacion.stop();
    };
  }, [fase, ciclo, terminado, escala]);

  const reiniciar = () => {
    setCiclo(1);
    setFase(0);
    setTerminado(false);
  };

  return (
    <Pantalla sinPestanas>
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
        <Enlace texto="Volver" icono="atras" onPress={() => router.back()} />
        <Pressable
          accessibilityRole="switch"
          accessibilityState={{ checked: musica }}
          accessibilityLabel="Música de fondo"
          onPress={() => setMusica((m) => !m)}
          style={({ pressed }) => ({
            minHeight: TOQUE_MINIMO, paddingHorizontal: 14, borderRadius: radio.pastilla, flexDirection: 'row', alignItems: 'center', gap: 8,
            borderWidth: 1.5, borderColor: musica ? colores.texto : colores.bordeFuerte,
            backgroundColor: pressed ? colores.segmento : colores.superficie,
          })}
        >
          <Icono nombre={musica ? 'bocina' : 'bocinaApagada'} tamano={26} color={colores.texto} grosor={1.8} />
          <Text style={{ fontFamily: fuentes.textoMedio, fontSize: 16, color: colores.texto }}>{musica ? 'Música: sí' : 'Música: no'}</Text>
        </Pressable>
      </View>
      <View style={{ gap: 6, marginTop: espacio.s }}>
        <Titulo>Respiración guiada</Titulo>
        <Secundario style={{ fontSize: 17 }}>Siga el círculo. Si se pierde, solo vuelva a empezar con el siguiente.</Secundario>
      </View>

      <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', paddingVertical: espacio.xl, minHeight: 320 }}>
        <Animated.View
          accessibilityElementsHidden
          importantForAccessibility="no-hide-descendants"
          style={{
            width: 240, height: 240, borderRadius: 120, backgroundColor: colores.naranjaTenue,
            borderWidth: 2, borderColor: colores.naranja, transform: [{ scale: escala }],
          }}
        />
        <View style={{ position: 'absolute', alignItems: 'center', gap: 4 }} accessibilityLiveRegion="polite">
          <Text style={{ fontFamily: fuentes.titulo, fontSize: 34, color: colores.texto }}>
            {terminado ? 'Muy bien' : FASES[fase].nombre}
          </Text>
          <Secundario style={{ fontSize: 16 }}>{terminado ? 'Terminó la respiración' : FASES[fase].detalle}</Secundario>
        </View>
      </View>

      <Secundario style={{ textAlign: 'center', marginBottom: espacio.m }}>
        {error && musica ? 'No se pudo poner la música. ' : ''}
        {terminado ? 'Puede repetirla las veces que quiera.' : `Respiración ${ciclo} de ${CICLOS}`}
      </Secundario>
      <View style={{ gap: 8 }}>
        {terminado && <Boton texto="Repetir" onPress={reiniciar} />}
        <Boton texto="Terminar" variante={terminado ? 'contorno' : 'principal'} onPress={() => router.back()} />
      </View>
    </Pantalla>
  );
}
