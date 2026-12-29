import { useMemo, useState } from 'react';
import { Pressable, Text, useWindowDimensions, View } from 'react-native';
import { router } from 'expo-router';
import { BotonChico, EncabezadoCalma, Mensaje, SelectorNivel } from '@/components/calma';
import { Boton, Pantalla } from '@/components/ui';
import { cabe, generarSudoku, Sudoku as Tablero, TamanoSudoku } from '@/features/calma/sudoku';
import { colores, espacio, fuentes, radio, TOQUE_MINIMO } from '@/theme';

/**
 * Sudoku (spec 010). Se elige una casilla y luego un número. Sin tiempo.
 * Un número que se repite se marca con "✕" y con texto, no solo con color.
 */

const NIVELES: { valor: '4' | '6'; texto: string }[] = [
  { valor: '4', texto: 'Fácil 4×4' },
  { valor: '6', texto: 'Medio 6×6' },
];

const copiar = (t: number[][]) => t.map((f) => [...f]);

export default function Sudoku() {
  const { width } = useWindowDimensions();
  const [tablero, setTablero] = useState<Tablero>(() => generarSudoku(4));
  const [valores, setValores] = useState<number[][]>(() => copiar(tablero.inicial));
  const [elegida, setElegida] = useState<[number, number] | null>(null);
  const n = tablero.tamano;

  // Casillas de 56 px o más; si la pantalla es angosta, el tablero usa un poco del margen.
  const casilla = Math.max(TOQUE_MINIMO, Math.min(72, Math.floor((width - 2 * espacio.l) / n)));
  const anchoTablero = casilla * n;
  const margen = Math.min(0, (width - 2 * espacio.l - anchoTablero) / 2);

  const repetidas = useMemo(() => {
    const r = new Set<string>();
    valores.forEach((fila, f) => fila.forEach((v, c) => v !== 0 && !cabe(valores, f, c, v, n) && r.add(`${f}-${c}`)));
    return r;
  }, [valores, n]);

  const completo = valores.every((fila) => fila.every((v) => v !== 0)) && repetidas.size === 0;
  const fija = (f: number, c: number) => tablero.inicial[f][c] !== 0;

  const empezar = (tamano: TamanoSudoku) => {
    const nuevo = generarSudoku(tamano);
    setTablero(nuevo);
    setValores(copiar(nuevo.inicial));
    setElegida(null);
  };

  const poner = (v: number) => {
    if (!elegida || completo) return;
    const [f, c] = elegida;
    if (fija(f, c)) return;
    const nuevos = copiar(valores);
    nuevos[f][c] = v;
    setValores(nuevos);
  };

  /** Pista: llena la casilla elegida (o la primera vacía o equivocada) con el número correcto. */
  const pista = () => {
    if (completo) return;
    let destino = elegida && !fija(...elegida) && valores[elegida[0]][elegida[1]] !== tablero.solucion[elegida[0]][elegida[1]] ? elegida : null;
    if (!destino) {
      for (let f = 0; f < n && !destino; f++) {
        for (let c = 0; c < n && !destino; c++) if (valores[f][c] !== tablero.solucion[f][c]) destino = [f, c];
      }
    }
    if (!destino) return;
    const nuevos = copiar(valores);
    nuevos[destino[0]][destino[1]] = tablero.solucion[destino[0]][destino[1]];
    setValores(nuevos);
    setElegida(destino);
  };

  const mensaje = completo
    ? '¡Lo logró! Completó el sudoku.'
    : repetidas.size
      ? 'Hay números que se repiten. Están marcados con ✕.'
      : elegida
        ? fija(...elegida)
          ? 'Esa casilla ya viene con número. Elija una vacía.'
          : 'Ahora toque un número.'
        : 'Toque una casilla vacía.';

  return (
    <Pantalla sinPestanas>
      <EncabezadoCalma titulo="Sudoku" detalle={`Cada fila, columna y cuadro lleva los números del 1 al ${n}, sin repetir.`} />
      <SelectorNivel opciones={NIVELES} valor={String(n) as '4' | '6'} onCambio={(v) => empezar(Number(v) as TamanoSudoku)} />

      <View
        accessibilityLabel={`Tablero de ${n} por ${n}`}
        style={{ alignSelf: 'center', marginHorizontal: margen, borderWidth: 2.5, borderColor: colores.texto, borderRadius: 6, overflow: 'hidden' }}
      >
        {valores.map((fila, f) => (
          <View key={f} style={{ flexDirection: 'row' }}>
            {fila.map((v, c) => {
              const esFija = fija(f, c);
              const esElegida = elegida?.[0] === f && elegida?.[1] === c;
              const repetida = repetidas.has(`${f}-${c}`);
              const finFilaCaja = (f + 1) % tablero.cajaFilas === 0 && f < n - 1;
              const finColCaja = (c + 1) % tablero.cajaColumnas === 0 && c < n - 1;
              return (
                <Pressable
                  key={c}
                  accessibilityRole="button"
                  accessibilityState={{ selected: esElegida }}
                  accessibilityLabel={`Fila ${f + 1}, columna ${c + 1}: ${v || 'vacía'}${esFija ? ', fija' : ''}${repetida ? ', se repite' : ''}`}
                  onPress={() => setElegida([f, c])}
                  style={{
                    width: casilla, height: casilla, alignItems: 'center', justifyContent: 'center',
                    borderRightWidth: finColCaja ? 2.5 : c < n - 1 ? 1 : 0,
                    borderBottomWidth: finFilaCaja ? 2.5 : f < n - 1 ? 1 : 0,
                    borderColor: finColCaja || finFilaCaja ? colores.texto : colores.bordeFuerte,
                    backgroundColor: esElegida ? colores.naranjaTenue : esFija ? colores.fondoAlterno : colores.superficie,
                  }}
                >
                  {esElegida && (
                    <View pointerEvents="none" style={{ position: 'absolute', top: 3, left: 3, right: 3, bottom: 3, borderWidth: 2.5, borderColor: colores.naranja, borderRadius: 4 }} />
                  )}
                  <Text style={{ fontFamily: esFija ? fuentes.textoFuerte : fuentes.texto, fontSize: casilla > 64 ? 30 : 26, color: repetida ? colores.coralTexto : esFija ? colores.texto : colores.textoSuave }}>
                    {v || ''}
                  </Text>
                  {repetida && (
                    <Text style={{ position: 'absolute', top: 1, right: 4, fontFamily: fuentes.textoFuerte, fontSize: 16, color: colores.coralTexto }}>✕</Text>
                  )}
                </Pressable>
              );
            })}
          </View>
        ))}
      </View>

      <Mensaje exito={completo}>{mensaje}</Mensaje>

      {!completo && (
        <View style={{ gap: 8 }}>
          {/* En 6×6 van tres por fila: seis en una sola fila quedarían de menos de 56 px. */}
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
            {Array.from({ length: n }, (_, i) => i + 1).map((num) => (
              <Pressable
                key={num}
                accessibilityRole="button"
                accessibilityLabel={`Poner ${num}`}
                onPress={() => poner(num)}
                style={({ pressed }) => ({
                  flexBasis: n === 6 ? '30%' : '22%', flexGrow: 1, minHeight: TOQUE_MINIMO + 4, borderRadius: radio.boton, alignItems: 'center', justifyContent: 'center',
                  backgroundColor: pressed ? colores.segmento : colores.superficie, borderWidth: 1.5, borderColor: colores.texto,
                })}
              >
                <Text style={{ fontFamily: fuentes.textoFuerte, fontSize: 24, color: colores.texto }}>{num}</Text>
              </Pressable>
            ))}
          </View>
          <View style={{ flexDirection: 'row', gap: 8 }}>
            <BotonChico texto="Borrar" onPress={() => poner(0)} />
            <BotonChico texto="Pista" onPress={pista} />
            <BotonChico texto="Nuevo" onPress={() => empezar(n)} />
          </View>
        </View>
      )}

      <View style={{ marginTop: 'auto', paddingTop: espacio.l, gap: 8 }}>
        {completo && <Boton texto="Jugar otra vez" onPress={() => empezar(n)} />}
        <Boton texto="Terminar" variante="contorno" onPress={() => router.back()} />
      </View>
    </Pantalla>
  );
}
