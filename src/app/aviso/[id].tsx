import { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, View } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { TarjetaAvisoRecibido } from '@/components/off';
import { Boton, Cuerpo, Enlace, Pantalla, Secundario, Titulo } from '@/components/ui';
import { AvisoRecibido, avisoRecibido, marcarAvisoVisto } from '@/data/repositorio';
import { useSesion } from '@/session/Sesion';
import { colores, espacio } from '@/theme';

/**
 * Lo que abre la notificación de apoyo (spec 015). Puede llegar antes que el aviso: si todavía no está en el celular,
 * se sincroniza y se vuelve a buscar.
 */
export default function Aviso() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { db, contexto, version, sincronizarAhora, refrescar } = useSesion();
  const [aviso, setAviso] = useState<AvisoRecibido | null | undefined>(undefined);
  const [buscando, setBuscando] = useState(true);
  const pidio = useRef(false);
  const usuarioId = contexto?.usuarioId;

  useEffect(() => {
    if (!db || !usuarioId || !id) return;
    let vigente = true;
    avisoRecibido(db, usuarioId, id).then((a) => {
      if (!vigente) return;
      setAviso(a);
      if (a || pidio.current) return setBuscando(false);
      if (!sincronizarAhora) return; // la sincronización todavía arranca: se vuelve a intentar cuando esté lista
      pidio.current = true;
      setBuscando(true);
      sincronizarAhora().catch(() => {}).finally(() => vigente && setBuscando(false));
    }, () => vigente && setBuscando(false));
    return () => {
      vigente = false;
    };
  }, [db, usuarioId, id, version, sincronizarAhora]);

  const aHoy = () => router.replace('/hoy');
  if (!contexto) return null;

  return (
    <Pantalla sinPestanas>
      <Enlace texto="Hoy" icono="atras" onPress={aHoy} />
      <View style={{ marginTop: espacio.m, gap: espacio.l }}>
        {aviso ? (
          <TarjetaAvisoRecibido
            aviso={aviso}
            onEnterado={async () => {
              if (db) await marcarAvisoVisto(db, contexto.usuarioId, aviso.id).catch(() => {});
              refrescar();
              aHoy();
            }}
          />
        ) : buscando ? (
          <View style={{ alignItems: 'center', gap: espacio.m, paddingVertical: espacio.xl }}>
            <ActivityIndicator color={colores.coralBoton} size="large" />
            <Cuerpo>Buscando el aviso…</Cuerpo>
          </View>
        ) : (
          <View style={{ gap: espacio.s }}>
            <Titulo>No encontramos este aviso</Titulo>
            <Cuerpo style={{ color: colores.textoSecundario }}>
              Puede ser que lo hayan retirado o que falte internet. Revise la pantalla Hoy en un momento.
            </Cuerpo>
          </View>
        )}
        <Secundario style={{ fontSize: 16 }}>Si hay una caída o una emergencia, llame al 911.</Secundario>
        {!aviso && !buscando && <Boton texto="Volver a Hoy" onPress={aHoy} />}
      </View>
    </Pantalla>
  );
}
