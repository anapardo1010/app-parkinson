import { useState } from 'react';
import { View } from 'react-native';
import { router } from 'expo-router';
import { Filtro, LlamadaDirecta, Reporte, SelectorEstado, TarjetaContacto } from '@/components/directorio';
import { Cuerpo, Enlace, Pantalla, Secundario, Titulo } from '@/components/ui';
import {
  contactosDirectorio, deshacerReporte, estadoInicialDirectorio, estadosDirectorio, reportarContacto, sugerirContacto,
} from '@/data/repositorio';
import { useDatos, useSesion } from '@/session/Sesion';
import { espacio } from '@/theme';

/** Directorio de apoyo (spec 014). Lee la base del celular: funciona sin internet. */
export default function Directorio() {
  const { db, contexto } = useSesion();
  const [elegido, setElegido] = useState<string | null>(null);
  const [categoria, setCategoria] = useState('todas');
  const datos = useDatos(
    async (base, u, p) => {
      const estado = elegido ?? (await estadoInicialDirectorio(base, u, p));
      return { estado, estados: await estadosDirectorio(base), contactos: await contactosDirectorio(base, estado) };
    },
    [elegido],
  );

  const contactos = datos?.contactos ?? [];
  const elegirEstado = (codigo: string) => {
    setElegido(codigo);
    setCategoria('todas');
  };

  // Solo las categorías que tienen algo en este estado: ningún filtro lleva a una lista vacía.
  const categorias = [...new Map(contactos.map((c) => [c.categoria, c.categoriaEtiqueta]))];
  const vigente = categorias.some(([codigo]) => codigo === categoria) ? categoria : 'todas';

  return (
    <Pantalla sinPestanas>
      <Enlace texto="Aprende" icono="atras" onPress={() => router.back()} />
      <View style={{ gap: 4, marginTop: espacio.s }}>
        <Titulo style={{ fontSize: 30 }}>Directorio de apoyo</Titulo>
        <Secundario>Aparecer aquí no es una recomendación médica.</Secundario>
      </View>

      <View style={{ gap: 12, marginTop: espacio.m }}>
        <LlamadaDirecta principal numero="911" texto="En una emergencia, llame primero aquí." etiqueta="Emergencias: llamar al 911" />
        <LlamadaDirecta
          numero="800 911 2000" texto="Línea de la Vida. Apoyo emocional gratuito, las 24 horas." etiqueta="Línea de la Vida: llamar al 800 911 2000"
        />
      </View>

      {db && contexto && datos && (
        <>
          <View style={{ marginTop: espacio.l }}>
            <SelectorEstado estados={datos.estados} elegido={datos.estado} onElegir={elegirEstado} />
          </View>

          {categorias.length > 1 && (
            <View accessibilityRole="radiogroup" style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10, marginTop: espacio.m }}>
              <Filtro texto="Todos" activo={vigente === 'todas'} onPress={() => setCategoria('todas')} />
              {categorias.map(([codigo, etiqueta]) => (
                <Filtro key={codigo} texto={etiqueta} activo={vigente === codigo} onPress={() => setCategoria(codigo)} />
              ))}
            </View>
          )}

          <View style={{ gap: espacio.m, marginTop: espacio.m }}>
            {/* El filtro oculta, no quita: así no se pierde un comentario a medias ni la opción de deshacer. */}
            {contactos.map((c) => (
              <View key={c.id} style={vigente !== 'todas' && c.categoria !== vigente && { display: 'none' }}>
                <TarjetaContacto
                  contacto={c}
                  onReportar={(comentario) => reportarContacto(db, contexto.usuarioId, c.id, comentario)}
                  onDeshacer={(id) => deshacerReporte(db, contexto.usuarioId, id)}
                />
              </View>
            ))}
          </View>

          {!contactos.length && (
            <View key={datos.estado} style={{ gap: 12 }}>
              <Cuerpo>Todavía no tenemos contactos en este estado. Si conoce uno, avísenos.</Cuerpo>
              <Reporte
                boton="Avisar de un lugar" pregunta="¿Cómo se llama el lugar y cuál es su teléfono?" obligatorio
                onEnviar={(comentario) => sugerirContacto(db, contexto.usuarioId, datos.estado, comentario)}
                onDeshacer={(id) => deshacerReporte(db, contexto.usuarioId, id)}
              />
            </View>
          )}
        </>
      )}
    </Pantalla>
  );
}
