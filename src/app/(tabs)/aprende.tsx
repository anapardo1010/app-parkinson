import { useCallback, useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import { router, useFocusEffect } from 'expo-router';
import { Episodios, TarjetaFuente } from '@/components/aprende';
import { Icono } from '@/components/Icono';
import { Pantalla, Secundario, Titulo } from '@/components/ui';
import { fuentesAprende } from '@/data/repositorio';
import { actualizarFuentes } from '@/features/aprende/actualizar';
import { useDatos, useSesion } from '@/session/Sesion';
import { colores, espacio, fuentes } from '@/theme';

/** Aprende (spec 020). Primero muestra lo guardado en el celular y, mientras tanto, busca episodios nuevos. */
export default function Aprende() {
  const { db, version } = useSesion();
  const [descargas, setDescargas] = useState(0);
  const [buscando, setBuscando] = useState(true);
  const datos = useDatos(async (base) => ({ lista: await fuentesAprende(base), descargas }), [descargas]);
  const lista = datos?.lista ?? [];

  // `version` también cambia al recuperar internet: así se intenta otra vez sin salir de la pantalla.
  useFocusEffect(
    useCallback(() => {
      if (!db) return;
      let vigente = true;
      setBuscando(true);
      actualizarFuentes(db).catch(() => false).then((hubo) => {
        if (!vigente) return;
        setBuscando(false);
        if (hubo) setDescargas((n) => n + 1);
      });
      return () => {
        vigente = false;
      };
      // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [db, version]),
  );

  return (
    <Pantalla>
      <View style={{ gap: 4 }}>
        <Titulo>Aprende</Titulo>
        <Secundario>Fuentes para conocer más sobre el Parkinson.</Secundario>
      </View>

      <View style={{ gap: espacio.l, marginTop: espacio.m }}>
        {lista.map((f) => <TarjetaFuente key={f.id} fuente={f} />)}
      </View>

      <Pressable
        accessibilityRole="button"
        onPress={() => router.push('/directorio')}
        style={{
          marginTop: espacio.l, minHeight: 56, paddingHorizontal: 16, paddingVertical: 10, borderRadius: 14, borderWidth: 1.5, borderColor: colores.coralTexto,
          flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8,
        }}
      >
        <Text style={{ flex: 1, fontFamily: fuentes.textoMedio, fontSize: 18, color: colores.coralTexto }}>Directorio de apoyo: hospitales, estancias y más</Text>
        <Icono nombre="adelante" tamano={20} color={colores.coralTexto} />
      </Pressable>

      {/* Hasta leer lo recién guardado sigue "Buscando": así no aparece un aviso de conexión por un instante. */}
      {lista.map((f) => <Episodios key={f.id} fuente={f} buscando={buscando || datos?.descargas !== descargas} varias={lista.length > 1} />)}
    </Pantalla>
  );
}
