import { useEffect, useState } from 'react';
import { Linking, Pressable, Text, View } from 'react-native';
import { LINEA_DE_LA_VIDA } from '@/config/ayuda';
import type { InstrumentoConfig } from '@/features/cuestionarios/definicion';
import { mensajeFinal } from '@/features/cuestionarios/resultado';
import { enlaceLlamar } from '@/features/directorio/enlaces';
import { avisar } from '@/lib/avisar';
import { colores, espacio, fuentes, radio, TOQUE_MINIMO } from '@/theme';
import { Icono } from './Icono';
import { Aviso, Boton, Cuerpo, Enlace, Secundario, Titulo } from './ui';

/** Tarjeta de Hoy cuando toca un cuestionario (spec 002). Solo la ve la persona con Parkinson. */
export function TarjetaCuestionario({ aMedias, onContestar, onPosponer }: { aMedias: boolean; onContestar: () => void; onPosponer: () => void }) {
  return (
    <View style={{ gap: 14, backgroundColor: colores.superficie, borderWidth: 1, borderColor: colores.borde, borderRadius: radio.tarjeta, padding: espacio.m }}>
      <View style={{ gap: 4 }}>
        <Text style={{ fontFamily: fuentes.textoMedio, fontSize: 20, lineHeight: 27, color: colores.texto }}>
          {aMedias ? 'Dejó un cuestionario a la mitad' : 'Tiene un cuestionario de 5 minutos'}
        </Text>
        <Cuerpo style={{ color: colores.textoSecundario }}>
          {aMedias ? 'Sus respuestas siguen guardadas en este celular.' : 'Es sobre cómo se ha sentido. Puede contestarlo cuando quiera.'}
        </Cuerpo>
      </View>
      <Boton texto={aMedias ? 'Continuar' : 'Contestar'} onPress={onContestar} />
      <Boton texto="Recordármelo mañana" variante="contorno" onPress={onPosponer} />
    </View>
  );
}

/** Antes de la primera pregunta: quién contesta y qué no es. */
export function InicioCuestionario({ inst, aMedias, onEmpezar }: { inst: InstrumentoConfig; aMedias: boolean; onEmpezar: () => void }) {
  return (
    <>
      <View style={{ gap: espacio.m, marginTop: espacio.s }}>
        <Titulo>{inst.nombre}</Titulo>
        <Cuerpo>{`Son ${inst.preguntas.length} preguntas. Toma unos 5 minutos.`}</Cuerpo>
        <Cuerpo>Conteste usted. Alguien puede leerle las preguntas en voz alta, pero las respuestas son suyas.</Cuerpo>
        <Cuerpo>No hay respuestas buenas ni malas. Puede salir y continuar después.</Cuerpo>
        <Cuerpo>Este cuestionario no da un diagnóstico.</Cuerpo>
      </View>
      <View style={{ marginTop: 'auto', paddingTop: espacio.xl, gap: 12 }}>
        {inst.provisional && <Aviso>Uso provisional: falta que lo revise un especialista.</Aviso>}
        {inst.fuente && <Secundario>{`Fuente: ${inst.fuente}`}</Secundario>}
        <Boton texto={aMedias ? 'Continuar' : 'Empezar'} onPress={onEmpezar} />
      </View>
    </>
  );
}

/** "Volver a Hoy" queda donde estaba "Guardar": con temblor, un segundo toque se saltaría el mensaje. */
const PAUSA_MS = 1000;

/** Al terminar. Nunca muestra el puntaje. La línea de ayuda sale siempre, para no revelar el resultado. */
export function FinCuestionario({ inst, puntaje, onSalir }: { inst: InstrumentoConfig; puntaje: number; onSalir: () => void }) {
  const { telefono, texto } = LINEA_DE_LA_VIDA;
  const [listo, setListo] = useState(false);
  useEffect(() => {
    const reloj = setTimeout(() => setListo(true), PAUSA_MS);
    return () => clearTimeout(reloj);
  }, []);
  return (
    <>
      <View accessibilityLiveRegion="polite" style={{ gap: espacio.m, marginTop: espacio.xl }}>
        <Icono nombre="check" tamano={40} color={colores.verdeTexto} grosor={2} />
        <Text accessibilityRole="header" style={{ fontFamily: fuentes.tituloMedio, fontSize: 24, lineHeight: 33, color: colores.texto }}>{mensajeFinal(inst, puntaje)}</Text>
      </View>
      <View style={{ marginTop: 'auto', paddingTop: espacio.xl, gap: 12 }}>
        {inst.lineaDeAyuda && (
          <View style={{ gap: 4 }}>
            <Secundario>{texto}</Secundario>
            <View style={{ minHeight: TOQUE_MINIMO, justifyContent: 'center' }}>
              <Enlace
                texto={`Llamar al ${telefono}`} icono="telefono"
                onPress={() => { Linking.openURL(enlaceLlamar(telefono)).catch(() => avisar('Línea de la Vida', `Marque el ${telefono}.`)); }}
              />
            </View>
          </View>
        )}
        <Boton texto="Volver a Hoy" deshabilitado={!listo} onPress={onSalir} />
      </View>
    </>
  );
}

/** Respuesta de opción: todas del mismo tamaño. La elegida se marca con ícono, no solo con color. */
export function OpcionRespuesta({ etiqueta, activa, onPress }: { etiqueta: string; activa: boolean; onPress: () => void }) {
  return (
    <Pressable
      accessibilityRole="radio"
      aria-checked={activa}
      onPress={onPress}
      style={{
        minHeight: TOQUE_MINIMO, borderRadius: 14, paddingHorizontal: 18, paddingVertical: 10, flexDirection: 'row', alignItems: 'center', gap: 12, borderWidth: 1.5,
        borderColor: activa ? colores.texto : colores.bordeFuerte, backgroundColor: activa ? colores.texto : colores.blanco,
      }}
    >
      <Text style={{ flex: 1, fontFamily: fuentes.textoMedio, fontSize: 18, lineHeight: 25, color: activa ? colores.blanco : colores.texto }}>{etiqueta}</Text>
      <View style={{ width: 22 }}>{activa && <Icono nombre="check" tamano={22} color={colores.blanco} grosor={2.4} />}</View>
    </Pressable>
  );
}
