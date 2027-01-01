import { useEffect, useRef, useState } from 'react';
import { View } from 'react-native';
import { router } from 'expo-router';
import { Campo, Cuadricula, Seccion, Selector } from '@/components/formulario';
import { Boton, Enlace, Pantalla, Secundario, Titulo } from '@/components/ui';
import { agregarCita, Opcion, opcionesDe } from '@/data/repositorio';
import { HORAS_CITA } from '@/features/tratamiento/horas';
import { avisar } from '@/lib/avisar';
import { fechaISO, fechaLarga, horaLegible, sumarDias } from '@/lib/fechas';
import { useSesion } from '@/session/Sesion';
import { espacio } from '@/theme';

/** Opción de la lista para escribir una especialidad que no está (spec 022). No es un código del catálogo. */
const OTRA = 'otra';

/** Agregar una cita médica. El formulario empieza vacío: la persona elige o escribe la especialidad, y elige la hora. */
export default function NuevaCita() {
  const { db, contexto, acceso, refrescar } = useSesion();
  const [especialidades, setEspecialidades] = useState<Opcion[]>([]);
  const [especialidad, setEspecialidad] = useState<string | null>(null);
  const [otra, setOtra] = useState('');
  const [enDias, setEnDias] = useState(0);
  const [hora, setHora] = useState<string | null>(null);
  const [medico, setMedico] = useState('');
  const [lugar, setLugar] = useState('');
  const [guardando, setGuardando] = useState(false);
  /** Dos toques seguidos llegan antes de que el botón se deshabilite. */
  const ocupado = useRef(false);

  useEffect(() => {
    if (!db || !contexto || !acceso) return;
    (async () => {
      setEspecialidades(await opcionesDe(db, 'especialidad'));
    })();
  }, [db, contexto, acceso]);

  if (!contexto || !acceso) return <Pantalla sinPestanas>{null}</Pantalla>;

  const dia = sumarDias(new Date(), enDias);
  const textoDia = enDias === 0 ? 'Hoy' : enDias === 1 ? 'Mañana' : fechaLarga(dia);

  const listo = especialidad === OTRA ? !!otra.trim() : !!especialidad;

  const guardar = async () => {
    if (ocupado.current || !db || !listo || !hora) return;
    ocupado.current = true;
    setGuardando(true);
    try {
      await agregarCita(db, contexto.usuarioId, acceso.pacienteId, {
        ...(especialidad === OTRA ? { especialidad: null, especialidadOtra: otra } : { especialidad }),
        fechaHora: `${fechaISO(dia)}T${hora}`, medico: medico.trim(), lugar: lugar.trim(),
      });
      refrescar();
      router.back();
    } catch (e) {
      ocupado.current = false;
      setGuardando(false);
      avisar('No se pudo guardar', e instanceof Error ? e.message : String(e));
    }
  };

  return (
    <Pantalla sinPestanas>
      <Enlace texto="Cancelar" icono="atras" onPress={() => router.back()} />
      <View style={{ gap: 8, marginTop: espacio.s }}>
        <Titulo>Agregar cita</Titulo>
        <Secundario>La verá en &quot;Hoy&quot; y en su tratamiento, para tenerla a la mano.</Secundario>
      </View>

      <Seccion titulo="Especialidad">
        <Cuadricula
          columnas={2}
          opciones={[...especialidades.map((e) => ({ valor: e.codigo, texto: e.etiqueta })), { valor: OTRA, texto: 'Otra especialidad' }]}
          elegidas={especialidad ? [especialidad] : []}
          onCambio={([e]) => setEspecialidad(e)}
        />
        {especialidad === OTRA && <Campo etiqueta="Escriba la especialidad" valor={otra} onCambio={setOtra} />}
      </Seccion>

      <Seccion titulo="Día">
        <Selector
          flechas
          texto={textoDia}
          etiquetaMenos="Día anterior"
          etiquetaMas="Día siguiente"
          sinMenos={enDias <= 0}
          onMenos={() => setEnDias(Math.max(0, enDias - 1))}
          onMas={() => setEnDias(enDias + 1)}
        />
      </Seccion>

      <Seccion titulo="Hora">
        <Cuadricula columnas={4} opciones={HORAS_CITA.map((h) => ({ valor: h, texto: horaLegible(h).replace(':00', '') }))} elegidas={hora ? [hora] : []} onCambio={([h]) => setHora(h)} />
      </Seccion>

      <Seccion titulo="Detalles">
        <Campo etiqueta="Médico o especialista" valor={medico} onCambio={setMedico} opcional />
        <Campo etiqueta="Lugar" valor={lugar} onCambio={setLugar} opcional />
      </Seccion>

      <View style={{ marginTop: 'auto', paddingTop: espacio.xl, gap: 12 }}>
        <Boton texto="Guardar" icono="check" onPress={guardar} deshabilitado={guardando || !listo || !hora} />
      </View>
    </Pantalla>
  );
}
