import { useState } from 'react';
import { Pressable, Text, useWindowDimensions, View } from 'react-native';
import { router } from 'expo-router';
import { BotonChico, EncabezadoCalma, Mensaje, SelectorNivel } from '@/components/calma';
import { Boton, Pantalla } from '@/components/ui';
import { aplicarPista, formada, NivelPalabra, nuevaPalabra, Palabra } from '@/features/calma/palabras';
import { colores, espacio, fuentes, radio, TOQUE_MINIMO } from '@/theme';

/**
 * Ordena las letras (spec 010). Se tocan las letras en orden; "Borrar" quita la última. Sin tiempo.
 */

const NIVELES: { valor: NivelPalabra; texto: string }[] = [
  { valor: 'facil', texto: 'Fácil' },
  { valor: 'medio', texto: 'Medio' },
  { valor: 'dificil', texto: 'Difícil' },
];

export default function Palabras() {
  const { width } = useWindowDimensions();
  const [nivel, setNivel] = useState<NivelPalabra>('facil');
  const [actual, setActual] = useState<Palabra>(() => nuevaPalabra('facil'));
  const [usadas, setUsadas] = useState<number[]>([]);
  const { palabra, letras } = actual;
  const texto = formada(letras, usadas);
  const lleno = usadas.length === palabra.length;
  const acierto = lleno && texto === palabra;

  const otra = (n: NivelPalabra = nivel) => {
    setNivel(n);
    setActual(nuevaPalabra(n, Math.random, n === nivel ? palabra : undefined));
    setUsadas([]);
  };

  const tocar = (i: number) => {
    if (lleno || usadas.includes(i)) return;
    setUsadas([...usadas, i]);
  };

  // El ancho de cada hueco sale del ancho real de la pantalla: con palabras largas en celulares
  // angostos, un ancho fijo dejaba letras fuera de la pantalla.
  const SEPARACION = 4;
  const disponible = width - 2 * espacio.l;
  const hueco = Math.max(20, Math.min(44, Math.floor((disponible - SEPARACION * (palabra.length - 1)) / palabra.length)));
  const letraHueco = Math.max(16, Math.round(hueco * 0.72));

  return (
    <Pantalla sinPestanas>
      <EncabezadoCalma titulo="Ordena las letras" detalle="Toque las letras en orden para formar una palabra. Sin prisa: no hay tiempo." />
      <SelectorNivel opciones={NIVELES} valor={nivel} onCambio={(n) => otra(n)} />

      {/* La palabra que se va formando */}
      <View
        accessibilityLabel={texto ? `Lleva: ${texto.split('').join(' ')}` : 'Aún no ha tocado letras'}
        style={{ flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: SEPARACION, marginVertical: espacio.m }}
      >
        {palabra.split('').map((_, i) => (
          <View
            key={i}
            style={{
              width: hueco, height: hueco + 14, alignItems: 'center', justifyContent: 'flex-end', paddingBottom: 4,
              borderBottomWidth: 3, borderColor: acierto ? colores.verde : i === usadas.length ? colores.naranja : colores.bordeFuerte,
            }}
          >
            <Text
              numberOfLines={1}
              adjustsFontSizeToFit
              maxFontSizeMultiplier={1.3}
              style={{ fontFamily: fuentes.textoFuerte, fontSize: letraHueco, color: acierto ? colores.verdeTexto : colores.texto, textAlign: 'center', width: hueco }}
            >
              {texto[i] ?? ''}
            </Text>
          </View>
        ))}
      </View>

      <Mensaje exito={acierto}>
        {acierto
          ? `¡Muy bien! La palabra es ${palabra}.`
          : lleno
            ? 'Casi. Toque "Borrar" para cambiar letras o pida una pista.'
            : `Palabra de ${palabra.length} letras.`}
      </Mensaje>

      {/* Letras para tocar */}
      {!acierto && (
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: 10, marginTop: espacio.s }}>
          {letras.map((l, i) => {
            const usada = usadas.includes(i);
            return (
              <Pressable
                key={i}
                accessibilityRole="button"
                accessibilityLabel={usada ? `${l}, ya usada` : `Letra ${l}`}
                accessibilityState={{ disabled: usada }}
                disabled={usada}
                onPress={() => tocar(i)}
                style={({ pressed }) => ({
                  width: TOQUE_MINIMO + 8, height: TOQUE_MINIMO + 8, borderRadius: radio.boton, alignItems: 'center', justifyContent: 'center',
                  borderWidth: usada ? 1 : 2, borderStyle: usada ? 'dashed' : 'solid',
                  borderColor: usada ? colores.bordeFuerte : colores.texto,
                  backgroundColor: usada ? 'transparent' : pressed ? colores.segmento : colores.superficie,
                })}
              >
                <Text style={{ fontFamily: fuentes.textoFuerte, fontSize: 28, color: usada ? colores.bordeFuerte : colores.texto }}>{l}</Text>
              </Pressable>
            );
          })}
        </View>
      )}

      {!acierto && (
        <View style={{ flexDirection: 'row', gap: 8, marginTop: espacio.l }}>
          <BotonChico texto="Borrar" deshabilitado={!usadas.length} onPress={() => setUsadas(usadas.slice(0, -1))} />
          <BotonChico texto="Pista" onPress={() => setUsadas(aplicarPista(palabra, letras, usadas))} />
          <BotonChico texto="Otra" onPress={() => otra()} />
        </View>
      )}

      <View style={{ marginTop: 'auto', paddingTop: espacio.l, gap: 8 }}>
        {acierto && <Boton texto="Otra palabra" onPress={() => otra()} />}
        <Boton texto="Terminar" variante="contorno" onPress={() => router.back()} />
      </View>
    </Pantalla>
  );
}
