import { useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import { router } from 'expo-router';
import { Icono, NombreIcono, Tulipan } from '@/components/Icono';
import { Boton, Enlace, Pantalla, Secundario, Titulo } from '@/components/ui';
import { colores, espacio, fuentes, radio } from '@/theme';

/**
 * Juego de memoria (spec 009). Seis tarjetas grandes, solo toques simples y sin tiempo.
 * Dos tarjetas que no forman pareja se quedan visibles hasta el siguiente toque: nada pasa solo.
 */

type Figura = { clave: string; nombre: string; icono: NombreIcono | 'tulipan' };

const FIGURAS: Figura[] = [
  { clave: 'sol', nombre: 'Sol', icono: 'hoy' },
  { clave: 'tulipan', nombre: 'Tulipán', icono: 'tulipan' },
  { clave: 'libro', nombre: 'Libro', icono: 'aprende' },
];

function barajar(): Figura[] {
  const cartas = [...FIGURAS, ...FIGURAS];
  for (let i = cartas.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [cartas[i], cartas[j]] = [cartas[j], cartas[i]];
  }
  return cartas;
}

export default function Memoria() {
  const [cartas, setCartas] = useState(barajar);
  const [abiertas, setAbiertas] = useState<number[]>([]);
  const [encontradas, setEncontradas] = useState<string[]>([]);
  const terminado = encontradas.length === FIGURAS.length;

  const tocar = (i: number) => {
    if (terminado || abiertas.includes(i) || encontradas.includes(cartas[i].clave)) return;
    // Si hay dos abiertas que no eran pareja, se voltean al tocar la siguiente.
    const actuales = abiertas.length === 2 ? [] : abiertas;
    const nuevas = [...actuales, i];
    setAbiertas(nuevas);
    if (nuevas.length === 2 && cartas[nuevas[0]].clave === cartas[nuevas[1]].clave) {
      setEncontradas((e) => [...e, cartas[i].clave]);
      setAbiertas([]);
    }
  };

  const otraVez = () => {
    setCartas(barajar());
    setAbiertas([]);
    setEncontradas([]);
  };

  return (
    <Pantalla sinPestanas>
      <Enlace texto="Volver" icono="atras" onPress={() => router.back()} />
      <View style={{ gap: 6, marginTop: espacio.s, marginBottom: espacio.l }}>
        <Titulo>Juego de memoria</Titulo>
        <Secundario style={{ fontSize: 17 }}>Encuentre las tres parejas. Sin prisa: no hay tiempo.</Secundario>
      </View>

      <View style={{ flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', rowGap: 14 }}>
        {cartas.map((c, i) => {
          const visible = abiertas.includes(i) || encontradas.includes(c.clave);
          const lista = encontradas.includes(c.clave);
          return (
            <Pressable
              key={i}
              accessibilityRole="button"
              accessibilityLabel={visible ? `Tarjeta ${i + 1}: ${c.nombre}${lista ? ', pareja encontrada' : ''}` : `Tarjeta ${i + 1}, boca abajo`}
              onPress={() => tocar(i)}
              style={{
                width: '47%', height: 128, borderRadius: radio.tarjeta, alignItems: 'center', justifyContent: 'center', gap: 6,
                borderWidth: 2,
                borderColor: lista ? colores.verde : visible ? colores.naranja : colores.bordeFuerte,
                backgroundColor: visible ? colores.superficie : colores.naranjaTenue,
              }}
            >
              {visible ? (
                <>
                  {c.icono === 'tulipan' ? <Tulipan tamano={56} /> : <Icono nombre={c.icono} tamano={52} color={colores.texto} grosor={1.6} />}
                  <Text style={{ fontFamily: fuentes.textoMedio, fontSize: 17, color: colores.texto }}>{c.nombre}</Text>
                </>
              ) : (
                <Text style={{ fontFamily: fuentes.titulo, fontSize: 34, color: colores.textoSecundario }}>?</Text>
              )}
            </Pressable>
          );
        })}
      </View>

      <View style={{ marginTop: 'auto', paddingTop: espacio.xl, gap: 8 }} accessibilityLiveRegion="polite">
        <Secundario style={{ textAlign: 'center' }}>
          {terminado ? '¡Lo logró! Encontró las tres parejas.' : `${encontradas.length} de ${FIGURAS.length} parejas`}
        </Secundario>
        {terminado && <Boton texto="Jugar otra vez" onPress={otraVez} />}
        <Boton texto="Terminar" variante={terminado ? 'contorno' : 'principal'} onPress={() => router.back()} />
      </View>
    </Pantalla>
  );
}
