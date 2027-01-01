import { ReactNode } from 'react';
import { Pressable, Text, View } from 'react-native';
import { buscarMedicamentos, MedicamentoCatalogo } from '@/features/tratamiento/buscar';
import { colores, fuentes, radio, TOQUE_MINIMO } from '@/theme';
import { Campo } from './formulario';
import { Icono } from './Icono';
import { Secundario } from './ui';

/** "100/25 mg · Madopar": lo que ayuda a reconocer la caja. */
export const detalleMedicamento = (m: MedicamentoCatalogo) => [m.presentacion, m.comercial].filter(Boolean).join(' · ');

const fila = {
  minHeight: TOQUE_MINIMO, borderRadius: radio.boton, borderWidth: 1.5, borderColor: colores.bordeFuerte, paddingHorizontal: 16, paddingVertical: 10,
  flexDirection: 'row', alignItems: 'center', gap: 12,
} as const;

function Textos({ titulo, detalle }: { titulo: string; detalle: string }) {
  return (
    <View style={{ flex: 1, gap: 2 }}>
      <Text style={{ fontFamily: fuentes.textoMedio, fontSize: 18, color: colores.texto }}>{titulo}</Text>
      {detalle ? <Secundario>{detalle}</Secundario> : null}
    </View>
  );
}

function Renglon({ titulo, detalle, onPress, children }: { titulo: string; detalle: string; onPress: () => void; children?: ReactNode }) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={[titulo, detalle].filter(Boolean).join(', ')}
      onPress={onPress}
      style={({ pressed }) => [fila, { backgroundColor: colores.blanco }, pressed && { opacity: 0.8 }]}
    >
      {children}
      <Textos titulo={titulo} detalle={detalle} />
    </Pressable>
  );
}

/** Busca por nombre genérico o comercial. "Otro medicamento" siempre está al final (spec 022). */
export function BuscadorMedicamento({
  lista,
  yaToma,
  texto,
  onTexto,
  onElegir,
  onOtro,
}: {
  lista: MedicamentoCatalogo[];
  yaToma: Set<string>;
  texto: string;
  onTexto: (t: string) => void;
  onElegir: (m: MedicamentoCatalogo) => void;
  onOtro: () => void;
}) {
  const resultados = buscarMedicamentos(lista, texto);
  const aviso = !texto.trim()
    ? 'Puede buscar por el nombre de la caja o el de la sustancia.'
    : resultados.length === 0
      ? 'No está en la lista. Puede escribirlo en "Otro medicamento".'
      : resultados.length === 1 ? '1 resultado' : `${resultados.length} resultados`;
  return (
    <View style={{ gap: 12 }}>
      <Campo etiqueta="Escriba el nombre" valor={texto} onCambio={onTexto} sinCorrector />
      <Secundario accessibilityLiveRegion="polite">{aviso}</Secundario>
      {resultados.map((m) =>
        yaToma.has(m.id) ? (
          <View key={m.id} accessible accessibilityLabel={`${m.nombre}, ${detalleMedicamento(m)}. Ya lo toma`} style={[fila, { backgroundColor: colores.superficie }]}>
            <Textos titulo={m.nombre} detalle={detalleMedicamento(m)} />
            <Icono nombre="check" tamano={20} color={colores.verdeTexto} grosor={2} />
            <Text style={{ fontFamily: fuentes.textoFuerte, fontSize: 16, color: colores.verdeTexto }}>Ya lo toma</Text>
          </View>
        ) : (
          <Renglon key={m.id} titulo={m.nombre} detalle={detalleMedicamento(m)} onPress={() => onElegir(m)} />
        ),
      )}
      <Renglon titulo="Otro medicamento" detalle="Si no aparece, escríbalo usted" onPress={onOtro}>
        <Icono nombre="mas" tamano={22} color={colores.texto} grosor={1.8} />
      </Renglon>
    </View>
  );
}
