import { useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import { router } from 'expo-router';
import { BotonChico, EncabezadoCalma, Mensaje, SelectorNivel } from '@/components/calma';
import { Boton, Pantalla } from '@/components/ui';
import { crearCartas, Figura, NivelMemoria, PAREJAS_POR_NIVEL } from '@/features/calma/memoria';
import { colores, espacio, fuentes, radio } from '@/theme';

/**
 * Juego de memoria (spec 010). Tarjetas grandes, solo toques simples y sin tiempo.
 * Dos tarjetas que no forman pareja se quedan visibles hasta el siguiente toque: nada pasa solo.
 */

const NIVELES: { valor: NivelMemoria; texto: string }[] = [
  { valor: 'facil', texto: 'Fácil' },
  { valor: 'medio', texto: 'Medio' },
  { valor: 'dificil', texto: 'Difícil' },
];

const ALTO: Record<NivelMemoria, number> = { facil: 128, medio: 108, dificil: 96 };

export default function Memoria() {
  const [nivel, setNivel] = useState<NivelMemoria>('facil');
  const [cartas, setCartas] = useState<Figura[]>(() => crearCartas('facil'));
  const [abiertas, setAbiertas] = useState<number[]>([]);
  const [encontradas, setEncontradas] = useState<string[]>([]);
  const parejas = PAREJAS_POR_NIVEL[nivel];
  const terminado = encontradas.length === parejas;
  const columnas = nivel === 'dificil' ? 3 : 2;

  const empezar = (n: NivelMemoria) => {
    setNivel(n);
    setCartas(crearCartas(n));
    setAbiertas([]);
    setEncontradas([]);
  };

  const abrir = (actuales: number[], i: number) => {
    const nuevas = [...actuales, i];
    if (nuevas.length === 2 && cartas[nuevas[0]].clave === cartas[nuevas[1]].clave) {
      setEncontradas((e) => [...e, cartas[i].clave]);
      setAbiertas([]);
    } else {
      setAbiertas(nuevas);
    }
  };

  const tocar = (i: number) => {
    if (terminado || abiertas.includes(i) || encontradas.includes(cartas[i].clave)) return;
    // Si hay dos abiertas que no eran pareja, se voltean al tocar la siguiente.
    abrir(abiertas.length === 2 ? [] : abiertas, i);
  };

  /** Pista: si hay una tarjeta abierta, abre su pareja; si no, abre una tarjeta. */
  const pista = () => {
    if (terminado) return;
    const actuales = abiertas.length === 2 ? [] : abiertas;
    const pendiente = (j: number) => !encontradas.includes(cartas[j].clave) && !actuales.includes(j);
    const j =
      actuales.length === 1
        ? cartas.findIndex((c, k) => k !== actuales[0] && c.clave === cartas[actuales[0]].clave)
        : cartas.findIndex((_, k) => pendiente(k));
    if (j >= 0) abrir(actuales, j);
  };

  return (
    <Pantalla sinPestanas>
      <EncabezadoCalma titulo="Memoria" detalle="Toque dos tarjetas para encontrar las parejas. Sin prisa: no hay tiempo." />
      <SelectorNivel opciones={NIVELES} valor={nivel} onCambio={empezar} />

      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 12 }}>
        {cartas.map((c, i) => {
          const lista = encontradas.includes(c.clave);
          const visible = abiertas.includes(i) || lista;
          return (
            <Pressable
              key={`${nivel}-${i}`}
              accessibilityRole="button"
              accessibilityLabel={visible ? `Tarjeta ${i + 1}: ${c.nombre}${lista ? ', pareja encontrada' : ''}` : `Tarjeta ${i + 1}, boca abajo`}
              onPress={() => tocar(i)}
              style={{
                flexBasis: columnas === 2 ? '47%' : '30%', flexGrow: 1, height: ALTO[nivel],
                borderRadius: radio.tarjeta, alignItems: 'center', justifyContent: 'center', gap: 4, borderWidth: 2,
                borderColor: lista ? colores.verde : visible ? colores.naranja : colores.bordeFuerte,
                backgroundColor: visible ? colores.superficie : colores.naranjaTenue,
              }}
            >
              {visible ? (
                <>
                  <Text style={{ fontSize: nivel === 'dificil' ? 36 : 44 }}>{c.emoji}</Text>
                  <Text style={{ fontFamily: fuentes.textoMedio, fontSize: 16, color: colores.texto }}>
                    {lista ? `✓ ${c.nombre}` : c.nombre}
                  </Text>
                </>
              ) : (
                <Text style={{ fontFamily: fuentes.titulo, fontSize: 34, color: colores.textoSecundario }}>?</Text>
              )}
            </Pressable>
          );
        })}
      </View>

      <View style={{ marginTop: 'auto', paddingTop: espacio.l, gap: 8 }}>
        <Mensaje exito={terminado}>
          {terminado ? `¡Lo logró! Encontró las ${parejas} parejas.` : `${encontradas.length} de ${parejas} parejas`}
        </Mensaje>
        {terminado ? (
          <Boton texto="Jugar otra vez" onPress={() => empezar(nivel)} />
        ) : (
          <View style={{ flexDirection: 'row', gap: 8 }}>
            <BotonChico texto="Pista" onPress={pista} />
            <BotonChico texto="Juego nuevo" onPress={() => empezar(nivel)} />
          </View>
        )}
        <Boton texto="Terminar" variante="contorno" onPress={() => router.back()} />
      </View>
    </Pantalla>
  );
}
