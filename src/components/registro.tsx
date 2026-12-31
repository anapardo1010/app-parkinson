import { Pressable, Text, TextInput, View } from 'react-native';
import { limpiarCodigo } from '@/data/nube/acceso';
import { colores, espacio, fuentes, radio, TOQUE_MINIMO } from '@/theme';
import { Icono, NombreIcono } from './Icono';

/** Piezas de las pantallas de registro (spec 005b). */

/** Mensaje de error con ícono, título y texto: nunca solo con color. */
export function MensajeError({ titulo, texto }: { titulo: string; texto: string }) {
  return (
    <View
      accessibilityRole="alert"
      accessibilityLiveRegion="assertive"
      style={{
        flexDirection: 'row', gap: 12, alignItems: 'flex-start', backgroundColor: colores.coralTenue,
        borderRadius: radio.tarjeta, padding: espacio.m,
      }}
    >
      <View style={{ width: 28, height: 28, borderRadius: 14, backgroundColor: colores.coralBoton, alignItems: 'center', justifyContent: 'center', marginTop: 1 }}>
        <Icono nombre="equis" tamano={16} color={colores.blanco} grosor={2.4} />
      </View>
      <View style={{ flex: 1, gap: 4 }}>
        <Text style={{ fontFamily: fuentes.textoFuerte, fontSize: 18, color: colores.texto }}>{titulo}</Text>
        <Text style={{ fontFamily: fuentes.texto, fontSize: 17, lineHeight: 24, color: colores.texto }}>{texto}</Text>
      </View>
    </View>
  );
}

/**
 * Campo para el código de 6 dígitos: 56 px o más de alto y dígitos de 30 px. Teclado numérico y
 * autocompletado del sistema. Pegar "123 456" funciona: se quitan espacios y guiones.
 */
export function CampoCodigo({ valor, onCambio, nativeID }: { valor: string; onCambio: (codigo: string) => void; nativeID?: string }) {
  return (
    <TextInput
      nativeID={nativeID}
      accessibilityLabel="Código de 6 dígitos"
      value={valor}
      onChangeText={(t) => onCambio(limpiarCodigo(t))}
      keyboardType="number-pad"
      textContentType="oneTimeCode"
      autoComplete="one-time-code"
      autoCorrect={false}
      placeholder="000000"
      placeholderTextColor="#A8A29A"
      style={{
        minHeight: 72, borderWidth: 1.5, borderColor: colores.bordeFuerte, borderRadius: radio.boton, backgroundColor: colores.blanco,
        paddingHorizontal: 18, fontFamily: fuentes.textoFuerte, fontSize: 32, letterSpacing: 10, color: colores.texto, textAlign: 'center',
      }}
    />
  );
}

export function CampoCorreo({ valor, onCambio, onEnviar }: { valor: string; onCambio: (t: string) => void; onEnviar: () => void }) {
  return (
    <TextInput
      accessibilityLabel="Correo electrónico"
      value={valor}
      onChangeText={onCambio}
      onSubmitEditing={onEnviar}
      keyboardType="email-address"
      textContentType="emailAddress"
      autoComplete="email"
      autoCapitalize="none"
      autoCorrect={false}
      returnKeyType="send"
      placeholder="nombre@ejemplo.com"
      placeholderTextColor="#A8A29A"
      style={{
        minHeight: TOQUE_MINIMO + 8, borderWidth: 1.5, borderColor: colores.bordeFuerte, borderRadius: radio.boton, backgroundColor: colores.blanco,
        paddingHorizontal: 16, fontFamily: fuentes.texto, fontSize: 20, color: colores.texto,
      }}
    />
  );
}

/** Opción grande para elegir quién usa la app. */
export function OpcionGrande({ titulo, detalle, icono, onPress }: { titulo: string; detalle: string; icono: NombreIcono; onPress: () => void }) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${titulo}. ${detalle}`}
      onPress={onPress}
      style={({ pressed }) => ({
        minHeight: 96, flexDirection: 'row', alignItems: 'center', gap: 16, padding: espacio.m,
        borderWidth: 1.5, borderColor: colores.bordeFuerte, borderRadius: radio.tarjeta, backgroundColor: colores.superficie,
        opacity: pressed ? 0.75 : 1,
      })}
    >
      <View style={{ width: 52, height: 52, borderRadius: 26, backgroundColor: colores.coralTenue, alignItems: 'center', justifyContent: 'center' }}>
        <Icono nombre={icono} tamano={26} color={colores.coralTexto} />
      </View>
      <View style={{ flex: 1, gap: 4 }}>
        <Text style={{ fontFamily: fuentes.textoFuerte, fontSize: 20, color: colores.texto }}>{titulo}</Text>
        <Text style={{ fontFamily: fuentes.texto, fontSize: 16, lineHeight: 22, color: colores.textoSecundario }}>{detalle}</Text>
      </View>
      <Icono nombre="adelante" tamano={22} color={colores.textoSecundario} />
    </Pressable>
  );
}
