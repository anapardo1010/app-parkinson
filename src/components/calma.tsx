import { ReactNode } from 'react';
import { Pressable, Text, View } from 'react-native';
import { router } from 'expo-router';
import { colores, espacio, fuentes, radio, TOQUE_MINIMO } from '@/theme';
import { Enlace, Secundario, Titulo } from './ui';

/** Piezas comunes de las pantallas de calma (spec 010). */

export function EncabezadoCalma({ titulo, detalle }: { titulo: string; detalle: string }) {
  return (
    <>
      <Enlace texto="Volver" icono="atras" onPress={() => router.back()} />
      <View style={{ gap: 6, marginTop: espacio.s, marginBottom: espacio.m }}>
        <Titulo>{titulo}</Titulo>
        <Secundario style={{ fontSize: 17 }}>{detalle}</Secundario>
      </View>
    </>
  );
}

/**
 * Selector de nivel con botones de 56 px. El elegido se marca con fondo oscuro y una palomita
 * en el texto: no depende solo del color.
 */
export function SelectorNivel<T extends string>({
  opciones,
  valor,
  onCambio,
}: {
  opciones: { valor: T; texto: string }[];
  valor: T;
  onCambio: (v: T) => void;
}) {
  return (
    <View accessibilityRole="radiogroup" style={{ flexDirection: 'row', gap: 8, marginBottom: espacio.m }}>
      {opciones.map((o) => {
        const activo = o.valor === valor;
        return (
          <Pressable
            key={o.valor}
            accessibilityRole="radio"
            accessibilityState={{ selected: activo }}
            accessibilityLabel={`Nivel ${o.texto}`}
            onPress={() => onCambio(o.valor)}
            style={({ pressed }) => ({
              flex: 1, minHeight: TOQUE_MINIMO, borderRadius: radio.boton, alignItems: 'center', justifyContent: 'center',
              borderWidth: 1.5, borderColor: activo ? colores.texto : colores.bordeFuerte,
              backgroundColor: activo ? colores.texto : colores.superficie, opacity: pressed ? 0.8 : 1,
            })}
          >
            <Text style={{ fontFamily: activo ? fuentes.textoFuerte : fuentes.textoMedio, fontSize: 17, color: activo ? colores.blanco : colores.texto }}>
              {activo ? `✓ ${o.texto}` : o.texto}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}

/** Botón secundario compacto (56 px) para "Pista", "Borrar" y similares, en fila. */
export function BotonChico({ texto, onPress, deshabilitado }: { texto: string; onPress: () => void; deshabilitado?: boolean }) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ disabled: !!deshabilitado }}
      disabled={deshabilitado}
      onPress={onPress}
      style={({ pressed }) => ({
        flex: 1, minHeight: TOQUE_MINIMO, borderRadius: radio.boton, borderWidth: 1.5, borderColor: colores.coralTexto,
        alignItems: 'center', justifyContent: 'center', paddingHorizontal: 8,
        opacity: deshabilitado ? 0.4 : pressed ? 0.7 : 1,
      })}
    >
      <Text style={{ fontFamily: fuentes.textoMedio, fontSize: 17, color: colores.coralTexto }}>{texto}</Text>
    </Pressable>
  );
}

/** Mensaje que se lee en voz alta con lector de pantalla cuando cambia. */
export function Mensaje({ children, exito }: { children: ReactNode; exito?: boolean }) {
  return (
    <View
      accessibilityLiveRegion="polite"
      style={{
        minHeight: 48, borderRadius: radio.tarjeta, padding: 12, justifyContent: 'center',
        backgroundColor: exito ? colores.fondoAlterno : 'transparent',
      }}
    >
      <Text style={{ fontFamily: exito ? fuentes.textoFuerte : fuentes.texto, fontSize: 18, color: exito ? colores.verdeTexto : colores.textoSecundario, textAlign: 'center' }}>
        {children}
      </Text>
    </View>
  );
}
