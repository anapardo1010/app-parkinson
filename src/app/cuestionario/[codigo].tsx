import { useEffect, useRef, useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { FinCuestionario, InicioCuestionario, OpcionRespuesta } from '@/components/cuestionario';
import { Aviso, Boton, Cuerpo, Enlace, Pantalla, Secundario, Titulo } from '@/components/ui';
import { guardarAplicacion, guardarEnCurso, instrumentoActivo, InstrumentoBD, leerEnCurso, RespuestaNueva } from '@/data/repositorio';
import { configDe, parteDe } from '@/features/cuestionarios/definicion';
import { puntajePorPartes } from '@/features/cuestionarios/resultado';
import { irSinRegreso } from '@/features/registro/navegar';
import { avisar } from '@/lib/avisar';
import { usePausa } from '@/lib/usePausa';
import { useSesion } from '@/session/Sesion';
import { colores, espacio, fuentes, TOQUE_MINIMO } from '@/theme';

type Paso = 'inicio' | 'preguntas' | 'fin';

/**
 * Pantalla GENÉRICA de cuestionarios: dibuja cualquier instrumento de src/config/cuestionarios.
 * Una pregunta por pantalla. Lo contestado se guarda en el celular en cada toque: se puede salir y continuar después.
 * Las escalas con partes (spec 002) tienen además una pantalla de inicio y una de cierre.
 */
export default function Cuestionario() {
  const { codigo, inicio } = useLocalSearchParams<{ codigo: string; inicio?: string }>();
  // inicio=1: viene del registro; al terminar (u omitir) se entra a la app.
  const alEntrar = inicio === '1';
  const salir = () => (alEntrar || !router.canGoBack() ? irSinRegreso('/hoy') : router.back());
  const { db, contexto, acceso, refrescar } = useSesion();
  const [inst, setInst] = useState<InstrumentoBD | null>(null);
  const [paso, setPaso] = useState<Paso>('preguntas');
  const [indice, setIndice] = useState(0);
  const [respuestas, setRespuestas] = useState<Record<string, RespuestaNueva>>({});
  const [puntaje, setPuntaje] = useState(0);
  const [retomada, setRetomada] = useState<number | null>(null);
  const guardando = useRef(false);
  const listo = usePausa(paso); // "Guardar" puede aparecer donde estaba "Continuar"

  const usuarioId = contexto?.usuarioId;
  const pacienteId = acceso?.pacienteId;
  useEffect(() => {
    if (!db || !codigo || !usuarioId || !pacienteId) return;
    let vigente = true;
    (async () => {
      const i = await instrumentoActivo(db, codigo);
      const previo = i && (await leerEnCurso(db, usuarioId, pacienteId, i.id).catch(() => null));
      if (!vigente || !i) return;
      if (previo) {
        setRespuestas(Object.fromEntries(previo.respuestas.map((r) => [r.preguntaId, r])));
        setIndice(Math.min(previo.indice, i.preguntas.length - 1));
        setRetomada(Math.min(previo.indice, i.preguntas.length - 1));
      }
      setPaso(configDe(i.codigo, i.version)?.partes ? 'inicio' : 'preguntas');
      setInst(i);
    })();
    return () => {
      vigente = false;
    };
  }, [db, codigo, usuarioId, pacienteId]);

  if (!db || !inst || !contexto || !acceso) return <Pantalla sinPestanas>{null}</Pantalla>;
  const config = configDe(inst.codigo, inst.version);

  if (inst.quien_responde === 'paciente' && acceso.rol !== 'paciente') {
    return (
      <Pantalla sinPestanas>
        <Enlace texto="Salir" icono="atras" onPress={salir} />
        <Titulo style={{ marginTop: espacio.s, marginBottom: espacio.m }}>{inst.nombre}</Titulo>
        <Cuerpo>{`Este cuestionario lo contesta ${acceso.nombre} en su celular. Usted puede leerle las preguntas en voz alta.`}</Cuerpo>
      </Pantalla>
    );
  }
  if (paso === 'inicio' && config) {
    return (
      <Pantalla sinPestanas>
        <Enlace texto="Salir" icono="atras" onPress={salir} />
        <InicioCuestionario inst={config} aMedias={Object.keys(respuestas).length > 0} onEmpezar={() => setPaso('preguntas')} />
      </Pantalla>
    );
  }
  if (paso === 'fin' && config) {
    return (
      <Pantalla sinPestanas>
        <FinCuestionario inst={config} puntaje={puntaje} onSalir={() => irSinRegreso('/hoy')} />
      </Pantalla>
    );
  }

  const pregunta = inst.preguntas[indice];
  const parte = config ? parteDe(config, config.preguntas[indice]) : null;
  const elegida = respuestas[pregunta.id];
  const ultima = indice === inst.preguntas.length - 1;

  const anotar = (siguientes: Record<string, RespuestaNueva>, enIndice: number) => {
    // Si no se pudo guardar lo que va a medias, la persona puede seguir contestando.
    guardarEnCurso(db, contexto.usuarioId, acceso.pacienteId, inst.id, { indice: enIndice, respuestas: Object.values(siguientes) }).catch(() => {});
  };
  const responder = (r: RespuestaNueva) => {
    const siguientes = { ...respuestas, [pregunta.id]: r };
    setRespuestas(siguientes);
    anotar(siguientes, indice);
  };
  const irA = (i: number) => {
    setIndice(i);
    anotar(respuestas, i);
  };

  const terminar = async () => {
    if (guardando.current) return; // dos toques seguidos no guardan dos veces
    guardando.current = true;
    try {
      const enOrden = inst.preguntas.flatMap((p) => respuestas[p.id] ?? []);
      await guardarAplicacion(db, contexto.usuarioId, acceso.pacienteId, inst.id, enOrden);
      refrescar();
      if (!config?.partes) return salir();
      setPuntaje(puntajePorPartes(config, enOrden.map((r) => r.valor ?? 0)).total);
      setPaso('fin');
    } catch {
      guardando.current = false;
      avisar('No se pudo guardar', 'Sus respuestas siguen en este celular. Intente otra vez.');
    }
  };

  const valoresEscala =
    pregunta.tipo === 'escala' && pregunta.minimo != null && pregunta.maximo != null
      ? Array.from({ length: pregunta.maximo - pregunta.minimo + 1 }, (_, i) => pregunta.minimo! + i)
      : [];

  return (
    // La llave regresa la pantalla al inicio en cada pregunta: las largas piden desplazarse.
    <Pantalla sinPestanas key={pregunta.id}>
      {alEntrar && indice === 0 ? (
        <View style={{ alignItems: 'flex-end' }}>
          <Enlace texto="Omitir por ahora" onPress={salir} />
        </View>
      ) : (
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', minHeight: TOQUE_MINIMO }}>
          <Enlace texto={indice === 0 ? 'Salir' : 'Atrás'} icono="atras" onPress={() => (indice === 0 ? salir() : irA(indice - 1))} />
          {indice > 0 && !alEntrar && <Enlace texto="Salir" onPress={salir} />}
        </View>
      )}
      {alEntrar && indice === 0 && (
        <View style={{ gap: 6, marginTop: espacio.s, marginBottom: espacio.m }}>
          <Titulo style={{ fontSize: 28 }}>Le damos la bienvenida</Titulo>
          <Secundario>{`Antes de empezar, ${inst.preguntas.length} preguntas para conocerle. Puede contestarlas después.`}</Secundario>
        </View>
      )}
      <View style={{ gap: 10, marginTop: espacio.s }}>
        {retomada === indice && !config?.partes && <Secundario>Continúa donde se quedó.</Secundario>}
        <Secundario>{`Pregunta ${indice + 1} de ${inst.preguntas.length}`}</Secundario>
        <View style={{ height: 4, borderRadius: 2, backgroundColor: colores.borde }}>
          <View style={{ height: 4, borderRadius: 2, width: `${((indice + 1) / inst.preguntas.length) * 100}%`, backgroundColor: colores.coralBoton }} />
        </View>
        {parte && <Cuerpo style={{ marginTop: espacio.s, color: colores.textoSecundario }}>{parte.instruccion}</Cuerpo>}
        <Titulo style={{ marginTop: parte ? 0 : espacio.m, fontSize: 26, lineHeight: 34 }}>{pregunta.texto}</Titulo>
      </View>

      {pregunta.tipo === 'escala' && (
        <View style={{ marginTop: espacio.xl, gap: 10 }}>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
            {valoresEscala.map((v) => {
              const activo = elegida?.valor === v;
              return (
                <Pressable
                  key={v}
                  accessibilityRole="radio"
                  aria-checked={activo}
                  accessibilityLabel={`${v}`}
                  onPress={() => responder({ preguntaId: pregunta.id, valor: v })}
                  style={{
                    width: 56, height: 56, borderRadius: 28, alignItems: 'center', justifyContent: 'center', borderWidth: 1.5,
                    borderColor: activo ? colores.coralBoton : '#CFC9C0', backgroundColor: activo ? colores.coralBoton : 'transparent',
                  }}
                >
                  <Text style={{ fontFamily: fuentes.textoMedio, fontSize: 18, color: activo ? colores.blanco : colores.texto }}>{v}</Text>
                </Pressable>
              );
            })}
          </View>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
            <Secundario>{pregunta.etiqueta_minimo}</Secundario>
            <Secundario>{pregunta.etiqueta_maximo}</Secundario>
          </View>
          {elegida && <Cuerpo>{`Eligió ${elegida.valor}`}</Cuerpo>}
        </View>
      )}

      {pregunta.tipo === 'opcion' && (
        <View accessibilityRole="radiogroup" style={{ marginTop: espacio.l, gap: 12 }}>
          {pregunta.opciones.map((o) => (
            <OpcionRespuesta
              key={o.id} etiqueta={o.etiqueta} activa={elegida?.opcionId === o.id}
              onPress={() => responder({ preguntaId: pregunta.id, opcionId: o.id, valor: o.valor })}
            />
          ))}
        </View>
      )}

      <View style={{ marginTop: 'auto', paddingTop: espacio.xl, gap: 12 }}>
        {inst.provisional && !config?.partes ? <Aviso>Preguntas provisionales de ejemplo. Las definitivas las definirán los especialistas.</Aviso> : null}
        <Boton
          texto={ultima ? 'Guardar' : 'Siguiente'}
          deshabilitado={!elegida || !listo}
          onPress={() => (ultima ? terminar() : irA(indice + 1))}
        />
      </View>
    </Pantalla>
  );
}
