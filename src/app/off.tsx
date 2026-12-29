import { useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { Icono, NombreIcono } from '@/components/Icono';
import { listaNombres } from '@/components/off';
import { Boton, Cuerpo, Etiqueta, Pantalla, Secundario, Titulo } from '@/components/ui';
import { avisadosDeRegistro, ContenidoCalma, contenidoCalma, deshacerEstado, estadoActual } from '@/data/repositorio';
import { avisar } from '@/lib/avisar';
import { horaLegible } from '@/lib/fechas';
import { useDatos, useSesion } from '@/session/Sesion';
import { colores, espacio, fuentes, radio } from '@/theme';

/**
 * Pantalla de calma al registrar un off (spec 009).
 * Primero lo que se puede hacer sin usar las manos; después lo que pide un poco más.
 */

const ICONO: Record<string, NombreIcono> = {
  respiracion: 'viento',
  meditacion: 'audifonos',
  musica: 'audifonos',
  podcast: 'audifonos',
  pelicula: 'pelicula',
  libro: 'aprende',
  juego: 'juego',
};

const SIN_MANOS = ['respiracion', 'meditacion', 'musica', 'podcast'];

function abrir(c: ContenidoCalma) {
  if (c.enlace?.startsWith('app:')) {
    router.push(c.enlace.slice(4) as never);
    return;
  }
  avisar(c.titulo, `${c.resumen ?? ''}\n\nContenido de ejemplo: lo elegirá y revisará el equipo.`);
}

export default function Off() {
  const { id } = useLocalSearchParams<{ id?: string }>();
  const { db, contexto, acceso, refrescar } = useSesion();
  const [deshaciendo, setDeshaciendo] = useState(false);
  const datos = useDatos(
    async (db, u, p) => ({
      estado: await estadoActual(db, u, p),
      avisados: id ? await avisadosDeRegistro(db, u, id) : [],
      contenido: await contenidoCalma(db),
    }),
    [id],
  );
  if (!contexto || !acceso) return null;

  const esPaciente = acceso.rol === 'paciente';
  const estado = datos?.estado ?? null;
  const esEsteRegistro = !!id && estado?.id === id;
  const sinManos = (datos?.contenido ?? []).filter((c) => SIN_MANOS.includes(c.tipo));
  const otros = (datos?.contenido ?? []).filter((c) => !SIN_MANOS.includes(c.tipo));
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

      {/* Aviso al acompañante. En la demo no hay servidor: se ve al entrar como esa persona. */}
      {esEsteRegistro && (
        <View style={{ marginTop: espacio.l, backgroundColor: colores.superficie, borderWidth: 1, borderColor: colores.borde, borderRadius: radio.tarjeta, padding: espacio.m, gap: 8 }}>
          {avisados.length ? (
            <>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                <Icono nombre="check" tamano={20} color={colores.verdeTexto} grosor={2.2} />
                <Text style={{ flex: 1, fontFamily: fuentes.textoMedio, fontSize: 18, color: colores.texto }}>
                  {`Le avisamos a ${listaNombres(avisados)}`}
                </Text>
              </View>
              <View style={{ backgroundColor: colores.coralTenue, borderRadius: 12, padding: 12, gap: 2 }}>
                <Secundario style={{ fontSize: 14 }}>{`Así le llega a ${listaNombres(avisados)}:`}</Secundario>
                <Text style={{ fontFamily: fuentes.textoMedio, fontSize: 16, color: colores.texto }}>
                  {`${acceso.nombre} registró que está en off (${horaLegible(estado!.ocurridoEn)}).`}
                </Text>
              </View>
              <Secundario style={{ fontSize: 14 }}>En esta demo, el aviso se ve al entrar como esa persona.</Secundario>
            </>
          ) : (
            <Secundario style={{ fontSize: 15 }}>
              {acceso.puedeAdministrar
                ? 'No eligió a quién avisar. Puede hacerlo en Perfil, Acompañantes.'
                : `${acceso.nombre} no eligió a nadie más para recibir avisos.`}
            </Secundario>
          )}
        </View>
      )}

      {sinManos.length > 0 && <Grupo titulo="Para escuchar o seguir sin usar las manos" elementos={sinManos} />}
      {otros.length > 0 && <Grupo titulo="Si tiene ganas" elementos={otros} />}

      <Secundario style={{ marginTop: espacio.l, fontSize: 15 }}>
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
        <Secundario style={{ textAlign: 'center', fontSize: 13 }}>Contenido de ejemplo: lo elegirá y revisará el equipo.</Secundario>
      </View>
    </Pantalla>
  );
}

function Grupo({ titulo, elementos }: { titulo: string; elementos: ContenidoCalma[] }) {
  return (
    <View style={{ marginTop: espacio.l }}>
      <Text style={{ fontFamily: fuentes.textoMedio, fontSize: 15, color: colores.textoSecundario, marginBottom: 4 }}>{titulo}</Text>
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
            <Secundario style={{ fontSize: 15 }}>{c.duracion_min ? `${c.resumen ?? ''} · ${c.duracion_min} min` : c.resumen ?? ''}</Secundario>
          </View>
          <Icono nombre="adelante" tamano={20} color={colores.coralTexto} />
        </Pressable>
      ))}
    </View>
  );
}
