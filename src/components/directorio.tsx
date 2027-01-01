import { useState } from 'react';
import { Linking, Modal, Platform, Pressable, Text, TextInput, View } from 'react-native';
import type { Contacto } from '@/data/repositorio';
import { enlaceLlamar, enlaceMapa, textoVerificado } from '@/features/directorio/enlaces';
import { avisar } from '@/lib/avisar';
import { colores, espacio, fuentes, radio, TOQUE_MINIMO } from '@/theme';
import { FilaOpcion } from './formulario';
import { Icono, NombreIcono } from './Icono';
import { Boton, Cuerpo, Enlace, Pantalla, Secundario, Titulo } from './ui';

/** Piezas del directorio de apoyo (spec 014). */

const ICONO_CATEGORIA: Record<string, NombreIcono> = {
  hospital: 'hospital', salud_mental: 'corazon', estancia: 'casa', asociacion: 'personas', rehabilitacion: 'movimiento',
};

/** Si el celular no puede abrirlo (una tableta sin teléfono, por ejemplo), se muestra el dato para usarlo de otra forma. */
const abrir = (enlace: string, titulo: string, dato: string) => {
  Linking.openURL(enlace).catch(() => avisar(titulo, dato));
};

/** Número siempre visible arriba del directorio. */
export function LlamadaDirecta({ numero, texto, etiqueta, principal }: { numero: string; texto: string; etiqueta: string; principal?: boolean }) {
  const color = principal ? colores.blanco : colores.texto;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={etiqueta}
      onPress={() => abrir(enlaceLlamar(numero), etiqueta, numero)}
      style={{
        minHeight: 64, borderRadius: radio.boton, borderWidth: 1.5, borderColor: colores.texto, backgroundColor: principal ? colores.texto : colores.blanco,
        paddingHorizontal: 16, paddingVertical: 12, flexDirection: 'row', alignItems: 'center', gap: 12,
      }}
    >
      <Icono nombre="telefono" tamano={24} color={color} />
      <View style={{ flex: 1, gap: 2 }}>
        <Text style={{ fontFamily: fuentes.titulo, fontSize: 22, lineHeight: 28, color }}>{numero}</Text>
        <Text style={{ fontFamily: fuentes.texto, fontSize: 16, lineHeight: 22, color }}>{texto}</Text>
      </View>
    </Pressable>
  );
}

/** Filtro de un toque. El elegido lleva una palomita, no solo otro color. */
export function Filtro({ texto, activo, onPress }: { texto: string; activo: boolean; onPress: () => void }) {
  const color = activo ? colores.blanco : colores.texto;
  return (
    <Pressable
      accessibilityRole="radio"
      accessibilityState={{ checked: activo }}
      onPress={onPress}
      style={{
        minHeight: TOQUE_MINIMO, paddingHorizontal: 18, borderRadius: radio.pastilla, borderWidth: 1.5, flexDirection: 'row', alignItems: 'center', gap: 6,
        borderColor: activo ? colores.texto : colores.bordeFuerte, backgroundColor: activo ? colores.texto : colores.blanco,
      }}
    >
      {activo && <Icono nombre="check" tamano={18} color={color} grosor={2} />}
      <Text style={{ fontFamily: fuentes.textoMedio, fontSize: 16, color }}>{texto}</Text>
    </Pressable>
  );
}

type Estado = { codigo: string; etiqueta: string };

/** Botón grande que abre la lista de estados en una pantalla completa. */
export function SelectorEstado({ estados, elegido, onElegir }: { estados: Estado[]; elegido: string; onElegir: (codigo: string) => void }) {
  const [abierto, setAbierto] = useState(false);
  const nombre = estados.find((e) => e.codigo === elegido)?.etiqueta ?? '';
  return (
    <>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`Estado: ${nombre}. Cambiar`}
        onPress={() => setAbierto(true)}
        style={{
          minHeight: 64, borderWidth: 1.5, borderColor: colores.bordeFuerte, borderRadius: radio.boton, backgroundColor: colores.blanco,
          paddingHorizontal: 16, paddingVertical: 10, flexDirection: 'row', alignItems: 'center', gap: 12,
        }}
      >
        <Text style={{ flex: 1, fontFamily: fuentes.texto, fontSize: 18, lineHeight: 24, color: colores.texto }}>
          Estado: <Text style={{ fontFamily: fuentes.textoFuerte }}>{nombre}</Text>
        </Text>
        <Icono nombre="abajo" tamano={24} color={colores.texto} />
      </Pressable>
      <Modal visible={abierto} animationType="none" onRequestClose={() => setAbierto(false)}>
        <Pantalla sinPestanas>
          <Enlace texto="Regresar" icono="atras" onPress={() => setAbierto(false)} />
          <Titulo style={{ fontSize: 30, marginTop: espacio.s }}>Elija su estado</Titulo>
          <View accessibilityRole="radiogroup" style={{ gap: 10, marginTop: espacio.m }}>
            {estados.map((e) => (
              <FilaOpcion
                key={e.codigo}
                titulo={e.etiqueta}
                elegida={e.codigo === elegido}
                onPress={() => {
                  onElegir(e.codigo);
                  setAbierto(false);
                }}
              />
            ))}
          </View>
        </Pantalla>
      </Modal>
    </>
  );
}

/**
 * Botón que abre un comentario y guarda el reporte. Después de enviarlo se puede deshacer.
 * `onEnviar` devuelve el id del reporte.
 */
export function Reporte({ boton, pregunta, obligatorio, accesible, onEnviar, onDeshacer }: {
  boton: string; pregunta: string; obligatorio?: boolean; accesible?: string;
  onEnviar: (comentario: string) => Promise<string>; onDeshacer: (id: string) => Promise<void>;
}) {
  const [paso, setPaso] = useState<'cerrado' | 'escribiendo' | 'enviado'>('cerrado');
  const [comentario, setComentario] = useState('');
  const [id, setId] = useState<string | null>(null);
  const [ocupado, setOcupado] = useState(false);

  const hacer = async (tarea: () => Promise<void>) => {
    if (ocupado) return;
    setOcupado(true);
    try {
      await tarea();
    } catch {
      avisar('No se pudo guardar', 'Intente otra vez en un momento.');
    } finally {
      setOcupado(false);
    }
  };
  const enviar = () => hacer(async () => {
    setId(await onEnviar(comentario));
    setComentario('');
    setPaso('enviado');
  });
  const deshacer = () => hacer(async () => {
    if (id) await onDeshacer(id);
    setId(null);
    setPaso('cerrado');
  });

  if (paso === 'cerrado') return <Boton variante="texto" texto={boton} etiquetaAccesible={accesible} onPress={() => setPaso('escribiendo')} />;
  if (paso === 'enviado') {
    return (
      <View accessibilityLiveRegion="polite" style={{ gap: 4 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
          <Icono nombre="check" tamano={22} color={colores.verdeTexto} grosor={2} />
          <Cuerpo style={{ flex: 1 }}>Gracias. El equipo lo va a revisar.</Cuerpo>
        </View>
        <Boton variante="texto" texto="Deshacer" etiquetaAccesible="Deshacer el reporte" deshabilitado={ocupado} onPress={deshacer} />
      </View>
    );
  }
  return (
    <View style={{ gap: 12 }}>
      <Cuerpo>{pregunta}{obligatorio ? '' : ' (opcional)'}</Cuerpo>
      <TextInput
        accessibilityLabel={pregunta}
        value={comentario}
        onChangeText={setComentario}
        maxLength={300}
        multiline
        style={{
          minHeight: 96, borderWidth: 1.5, borderColor: colores.bordeFuerte, borderRadius: radio.boton, backgroundColor: colores.blanco,
          padding: 16, fontFamily: fuentes.texto, fontSize: 18, color: colores.texto, textAlignVertical: 'top',
        }}
      />
      <Secundario>No escriba datos de usted ni de su salud.</Secundario>
      <Boton texto="Enviar" deshabilitado={ocupado || (obligatorio && !comentario.trim())} onPress={enviar} />
      <Boton variante="texto" texto="Cancelar" onPress={() => setPaso('cerrado')} />
    </View>
  );
}

export function TarjetaContacto({ contacto: c, onReportar, onDeshacer }: {
  contacto: Contacto; onReportar: (comentario: string) => Promise<string>; onDeshacer: (id: string) => Promise<void>;
}) {
  const { telefono, sitio_web: sitio, direccion } = c;
  return (
    <View style={{ borderWidth: 1, borderColor: colores.borde, borderRadius: radio.tarjeta, backgroundColor: colores.superficie, padding: espacio.m, gap: 12 }}>
      <View style={{ gap: 6 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
          <Icono nombre={ICONO_CATEGORIA[c.categoria] ?? 'hospital'} tamano={22} color={colores.textoSecundario} />
          <Secundario style={{ flex: 1, fontFamily: fuentes.textoMedio }}>{c.categoriaEtiqueta}</Secundario>
        </View>
        <Text accessibilityRole="header" style={{ fontFamily: fuentes.tituloMedio, fontSize: 21, lineHeight: 28, color: colores.texto }}>{c.nombre}</Text>
        {c.descripcion && <Cuerpo>{c.descripcion}</Cuerpo>}
        {telefono && <Cuerpo>Teléfono: <Text style={{ fontFamily: fuentes.textoFuerte }}>{telefono}</Text></Cuerpo>}
        <Cuerpo>{c.horario ? `Horario: ${c.horario}` : 'Horario: pregunte antes de ir.'}</Cuerpo>
        {direccion && <Cuerpo>{direccion}</Cuerpo>}
      </View>

      {telefono && (
        <Boton texto="Llamar" icono="telefono" etiquetaAccesible={`Llamar a ${c.nombre}`} onPress={() => abrir(enlaceLlamar(telefono), c.nombre, telefono)} />
      )}
      {sitio && (
        <Boton variante="contorno" texto="Sitio web" icono="sitio" etiquetaAccesible={`Sitio web de ${c.nombre}`} onPress={() => abrir(sitio, c.nombre, sitio)} />
      )}
      {direccion && (
        <Boton
          variante="contorno" texto="Cómo llegar" icono="lugar" etiquetaAccesible={`Cómo llegar a ${c.nombre}`}
          onPress={() => abrir(enlaceMapa(c.nombre, direccion, Platform.OS), c.nombre, direccion)}
        />
      )}

      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
        <Icono nombre={c.verificado_en ? 'check' : 'reloj'} tamano={20} color={colores.textoSecundario} />
        <Secundario style={{ flex: 1 }}>{textoVerificado(c.verificado_en)}</Secundario>
      </View>
      <Reporte
        boton="Este dato está mal" accesible={`Este dato está mal: ${c.nombre}`} pregunta="¿Qué está mal?"
        onEnviar={onReportar} onDeshacer={onDeshacer}
      />
    </View>
  );
}
