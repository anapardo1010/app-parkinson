import { Pressable, Text, View } from 'react-native';
import { EstadoEnPerfil } from '@/features/sincronizacion/texto';
import { colores, espacio, fuentes, radio } from '@/theme';
import { Icono, NombreIcono } from './Icono';

/** Piezas que dicen si los registros ya están en la nube (spec 005c). Siempre con ícono y texto. */

const COLOR: Partial<Record<NombreIcono, string>> = { check: colores.verde, equis: colores.coralBoton };

/** Renglón de Perfil. Tocarlo intenta enviar de nuevo. */
export function FilaSincronizacion({ estado, ocupado, onPress }: { estado: EstadoEnPerfil; ocupado: boolean; onPress: () => void }) {
  const titulo = ocupado ? 'Guardando…' : estado.titulo;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${titulo}. ${estado.detalle}`}
      accessibilityLiveRegion="polite"
      disabled={ocupado}
      onPress={onPress}
      style={({ pressed }) => ({
        minHeight: 64, paddingVertical: 10, borderBottomWidth: 1, borderColor: colores.borde,
        flexDirection: 'row', alignItems: 'center', gap: 12, opacity: pressed ? 0.7 : 1,
      })}
    >
      <View style={{ width: 32, height: 32, borderRadius: 16, alignItems: 'center', justifyContent: 'center', backgroundColor: COLOR[estado.icono] ?? colores.textoSecundario }}>
        <Icono nombre={estado.icono} tamano={18} color={colores.blanco} grosor={2.4} />
      </View>
      <View style={{ flex: 1, gap: 2 }}>
        <Text style={{ fontFamily: fuentes.textoMedio, fontSize: 18, color: colores.texto }}>{titulo}</Text>
        <Text style={{ fontFamily: fuentes.texto, fontSize: 16, lineHeight: 22, color: colores.textoSecundario }}>{estado.detalle}</Text>
      </View>
    </Pressable>
  );
}

/** Aviso discreto de Hoy: algo lleva más de un día sin enviarse. */
export function AvisoSinEnviar({ texto }: { texto: string }) {
  return (
    <View
      accessibilityRole="text"
      style={{ flexDirection: 'row', gap: 12, alignItems: 'center', backgroundColor: colores.superficie, borderWidth: 1, borderColor: colores.borde, borderRadius: radio.tarjeta, padding: espacio.m }}
    >
      <Icono nombre="reloj" tamano={24} color={colores.textoSecundario} />
      <Text style={{ flex: 1, fontFamily: fuentes.texto, fontSize: 17, lineHeight: 24, color: colores.texto }}>{texto}</Text>
    </View>
  );
}
