import { useEffect, useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import * as Network from 'expo-network';
import { Icono, NombreIcono } from '@/components/Icono';
import { listaNombres } from '@/components/off';
import { Boton, Cuerpo, Etiqueta, Pantalla, Secundario, Titulo } from '@/components/ui';
import { avisadosDeRegistro, avisosSinSubir, ContenidoCalma, contenidoCalma, deshacerEstado, estadoActual } from '@/data/repositorio';
import { precargarSonido } from '@/features/calma/reproductor';
import { textoAviso } from '../../supabase/functions/_compartido/avisos';
import { horaLegible } from '@/lib/fechas';
import { useDatos, useSesion } from '@/session/Sesion';
import { colores, espacio, fuentes, radio } from '@/theme';

/**
 * Pantalla de calma al registrar un off (spec 009).
 * Primero lo que se puede hacer sin usar las manos; después lo que pide un poco más.
 */

const ICONO: Record<string, NombreIcono> = {
  respiracion: 'viento',
  musica: 'audifonos',
  juego: 'juego',
};

const SIN_MANOS = ['respiracion', 'musica'];

async function hayInternet() {
  try {
    const red = await Network.getNetworkStateAsync();
    return !!(red.isInternetReachable ?? red.isConnected);
  } catch {
    return true; // sin saberlo, no se asusta a nadie
  }
}

/** Todo el contenido de calma abre una pantalla de la propia app (spec 010). */
function abrir(c: ContenidoCalma) {
  if (c.enlace?.startsWith('app:')) router.push(c.enlace.slice(4) as never);
}

export default function Off() {
  const { id } = useLocalSearchParams<{ id?: string }>();
  const { db, contexto, acceso, refrescar } = useSesion();
  const [deshaciendo, setDeshaciendo] = useState(false);
  // Prepara la música de la respiración mientras la persona lee esta pantalla (spec 010).
  useEffect(() => {
    const t = setTimeout(() => precargarSonido('acordes'), 400);
    return () => clearTimeout(t);
  }, []);
  const datos = useDatos(
    async (db, u, p) => ({
      estado: await estadoActual(db, u, p),
      avisados: id ? await avisadosDeRegistro(db, u, id) : [],
      // Sin internet el aviso espera en el celular (spec 015): se le dice a la persona.
      sinInternet: !!id && (await avisosSinSubir(db, id)) > 0 && !(await hayInternet()),
      contenido: await contenidoCalma(db),
    }),
    [id],
  );
  if (!contexto || !acceso) return null;

  const esPaciente = acceso.rol === 'paciente';
  const estado = datos?.estado ?? null;
  const esEsteRegistro = !!id && estado?.id === id;
  const sinManos = (datos?.contenido ?? []).filter((c) => SIN_MANOS.includes(c.tipo));
  const juegos = (datos?.contenido ?? []).filter((c) => !SIN_MANOS.includes(c.tipo));
  const avisados = datos?.avisados ?? [];

  const fueError = async () => {
    if (!db || !id || deshaciendo) return;
    setDeshaciendo(true);
    await deshacerEstado(db, contexto.usuarioId, id);
    refrescar();
    router.back();
  };

  return (
    <Pantalla sinPestanas>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Cerrar"
        onPress={() => router.back()}
        style={{ width: 48, height: 48, marginLeft: -10, alignItems: 'center', justifyContent: 'center' }}
      >
        <Icono nombre="cerrar" color={colores.texto} />
      </Pressable>

      <View style={{ gap: 8, marginTop: espacio.s }}>
        <Etiqueta>{estado ? `En off desde las ${horaLegible(estado.ocurridoEn)}` : 'Algo para relajarse'}</Etiqueta>
        <Titulo>{esPaciente ? 'Tómese un momento' : `Acompañe a ${acceso.nombre}`}</Titulo>
        <Cuerpo style={{ color: colores.textoSecundario }}>
          {esPaciente
            ? 'Siéntese en un lugar seguro y respire despacio. Elija algo que le ayude a estar tranquilo.'
            : `Ayude a ${acceso.nombre} a sentarse en un lugar seguro. Pueden elegir juntos algo para relajarse.`}
        </Cuerpo>
      </View>

      {/* Aviso a los acompañantes que eligió el paciente: les llega como notificación (spec 015). */}
      {esEsteRegistro && (
        <View style={{ marginTop: espacio.l, backgroundColor: colores.superficie, borderWidth: 1, borderColor: colores.borde, borderRadius: radio.tarjeta, padding: espacio.m, gap: 8 }}>
          {avisados.length ? (
            <>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                <Icono nombre="check" tamano={20} color={colores.verdeTexto} grosor={2.2} />
                <Text style={{ flex: 1, fontFamily: fuentes.textoMedio, fontSize: 18, color: colores.texto }}>
                  {datos?.sinInternet ? `Le avisaremos a ${listaNombres(avisados)}` : `Le avisamos a ${listaNombres(avisados)}`}
                </Text>
              </View>
              {datos?.sinInternet && (
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                  <Icono nombre="reloj" tamano={20} color={colores.texto} />
                  <Text style={{ flex: 1, fontFamily: fuentes.texto, fontSize: 16, color: colores.texto }}>
                    {avisados.length > 1 ? 'Sus acompañantes recibirán el aviso cuando haya internet.' : 'Su acompañante recibirá el aviso cuando haya internet.'}
                  </Text>
                </View>
              )}
              <View style={{ backgroundColor: colores.coralTenue, borderRadius: 12, padding: 12, gap: 2 }}>
                <Secundario style={{ fontSize: 16 }}>{`Así le llega a ${listaNombres(avisados)}:`}</Secundario>
                <Text style={{ fontFamily: fuentes.textoMedio, fontSize: 16, color: colores.texto }}>
                  {`${textoAviso(acceso.nombre).title}: ${textoAviso(acceso.nombre).body}`}
                </Text>
              </View>
            </>
          ) : (
            <Secundario style={{ fontSize: 16 }}>
              {acceso.puedeAdministrar
                ? 'No eligió a quién avisar. Puede hacerlo en Perfil, Acompañantes.'
                : `${acceso.nombre} no eligió a nadie más para recibir avisos.`}
            </Secundario>
          )}
        </View>
      )}

      {sinManos.length > 0 && <Grupo titulo="Para relajarse, sin usar las manos" elementos={sinManos} />}
      {juegos.length > 0 && <Grupo titulo="Juegos, si tiene ganas" elementos={juegos} />}

      <Secundario style={{ marginTop: espacio.l, fontSize: 16 }}>
        Si hay una caída o se siente mal de otra forma, llame al 911 o a su médico.
      </Secundario>

      <View style={{ marginTop: 'auto', paddingTop: espacio.xl, gap: 6 }}>
        <Boton texto="Volver a Hoy" onPress={() => router.back()} />
        {esEsteRegistro && acceso.puedeRegistrar && (
          <Pressable
            accessibilityRole="button"
            disabled={deshaciendo}
            onPress={fueError}
            style={{ minHeight: 48, alignItems: 'center', justifyContent: 'center' }}
          >
            <Text style={{ fontFamily: fuentes.textoMedio, fontSize: 16, color: colores.coralTexto }}>Lo registré por error</Text>
          </Pressable>
        )}
      </View>
    </Pantalla>
  );
}

function Grupo({ titulo, elementos }: { titulo: string; elementos: ContenidoCalma[] }) {
  return (
    <View style={{ marginTop: espacio.l }}>
      <Text style={{ fontFamily: fuentes.textoMedio, fontSize: 16, color: colores.textoSecundario, marginBottom: 4 }}>{titulo}</Text>
      {elementos.map((c) => (
        <Pressable
          key={c.id}
          accessibilityRole="button"
          accessibilityLabel={`${c.titulo}${c.duracion_min ? `, ${c.duracion_min} minutos` : ''}`}
          onPress={() => abrir(c)}
          style={({ pressed }) => ({
            minHeight: 76, paddingVertical: 10, borderTopWidth: 1, borderColor: colores.borde,
            flexDirection: 'row', alignItems: 'center', gap: 14, opacity: pressed ? 0.7 : 1,
          })}
        >
          <View style={{ width: 48, height: 48, borderRadius: 24, backgroundColor: colores.naranjaTenue, alignItems: 'center', justifyContent: 'center' }}>
            <Icono nombre={ICONO[c.tipo] ?? 'play'} tamano={24} color={colores.texto} />
          </View>
          <View style={{ flex: 1, gap: 2 }}>
            <Text style={{ fontFamily: fuentes.textoMedio, fontSize: 18, color: colores.texto }}>{c.titulo}</Text>
            <Secundario style={{ fontSize: 16 }}>{c.duracion_min ? `${c.resumen ?? ''} · ${c.duracion_min} min` : c.resumen ?? ''}</Secundario>
          </View>
          <Icono nombre="adelante" tamano={20} color={colores.coralTexto} />
        </Pressable>
      ))}
    </View>
  );
}
