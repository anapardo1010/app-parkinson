import { useEffect, useState } from 'react';
import { View } from 'react-native';
import { router } from 'expo-router';
import { Campo, Cuadricula, FilaOpcion, Seccion, Selector } from '@/components/formulario';
import { BuscadorMedicamento, detalleMedicamento } from '@/components/medicamento';
import { Aviso, Boton, Enlace, Pantalla, Secundario, Titulo } from '@/components/ui';
import {
  agregarPrescripcion,
  catalogoMedicamentos,
  MedicamentoCatalogo,
  Opcion,
  opcionesDe,
  tratamientoActual,
} from '@/data/repositorio';
import { mismoMedicamento } from '@/features/tratamiento/buscar';
import { HORAS_MEDICAMENTO } from '@/features/tratamiento/horas';
import { avisar } from '@/lib/avisar';
import { horaLegible } from '@/lib/fechas';
import { notificacionesDisponibles, programarRecordatorios } from '@/notifications/recordatorios';
import { useSesion } from '@/session/Sesion';
import { espacio } from '@/theme';

/** Agregar un medicamento. La persona lo busca o lo escribe, y elige las horas. */
export default function NuevoMedicamento() {
  const { db, contexto, acceso, refrescar } = useSesion();
  const [medicamentos, setMedicamentos] = useState<MedicamentoCatalogo[]>([]);
  const [unidades, setUnidades] = useState<Opcion[]>([]);
  const [yaToma, setYaToma] = useState<Set<string>>(new Set());
  const [texto, setTexto] = useState('');
  /** Nulo mientras busca; 'otro' cuando lo escribe. */
  const [elegido, setElegido] = useState<MedicamentoCatalogo | 'otro' | null>(null);
  const [nombre, setNombre] = useState('');
  const [presentacion, setPresentacion] = useState('');
  const [cantidad, setCantidad] = useState(1);
  const [unidad, setUnidad] = useState('tableta');
  const [horas, setHoras] = useState<string[]>([]);
  const [guardando, setGuardando] = useState(false);

  useEffect(() => {
    if (!db || !contexto || !acceso) return;
    (async () => {
      const [catalogo, uds, actual] = await Promise.all([
        catalogoMedicamentos(db, contexto.usuarioId, acceso.pacienteId),
        opcionesDe(db, 'unidad_dosis'),
        tratamientoActual(db, contexto.usuarioId, acceso.pacienteId),
      ]);
      setYaToma(new Set(actual.map((t) => t.medicamentoId)));
      setMedicamentos(catalogo);
      setUnidades(uds);
    })();
  }, [db, contexto, acceso]);

  if (!contexto || !acceso) return <Pantalla sinPestanas>{null}</Pantalla>;

  const elegir = (m: MedicamentoCatalogo) => {
    setElegido(m);
    setUnidad(m.presentacion?.startsWith('Parche') ? 'parche' : 'tableta');
  };
  const escribirOtro = () => {
    const escrito = texto.trim();
    setNombre(escrito.charAt(0).toUpperCase() + escrito.slice(1));
    setElegido('otro');
    setUnidad('tableta');
  };
  const repetido = elegido === 'otro' && medicamentos.some((m) => yaToma.has(m.id) && mismoMedicamento(m, { nombre, presentacion }));
  const listo = elegido === 'otro' ? !!nombre.trim() && !repetido : !!elegido;

  const guardar = async () => {
    if (!db || !elegido || !listo || !horas.length) return;
    setGuardando(true);
    try {
      await agregarPrescripcion(db, contexto.usuarioId, acceso.pacienteId, {
        ...(elegido === 'otro' ? { otro: { nombre, presentacion } } : { medicamentoId: elegido.id }), cantidad, unidad, horas,
      });
      refrescar();
      // En el celular se programan los recordatorios con todas las horas del tratamiento.
      if (notificacionesDisponibles) {
        // Lo del permiso de alarmas se pregunta solo con el primero. Si algo falla, el medicamento ya quedó guardado.
        const tratamiento = await tratamientoActual(db, contexto.usuarioId, acceso.pacienteId);
        await programarRecordatorios(acceso.pacienteId, tratamiento.flatMap((t) => t.horas), tratamiento.length === 1).catch(() => {});
      }
      router.back();
    } catch (e) {
      setGuardando(false);
      avisar('No se pudo guardar', e instanceof Error ? e.message : String(e));
    }
  };

  const unidadTexto = unidades.find((u) => u.codigo === unidad)?.etiqueta ?? unidad;
  const plural = cantidad > 1 && ['tableta', 'parche'].includes(unidad) ? `${unidadTexto}s` : unidadTexto;
  const cantidadTexto = String(cantidad).replace('.5', '½').replace(/^0½$/, '½');

  return (
    <Pantalla sinPestanas>
      <Enlace texto="Cancelar" icono="atras" onPress={() => router.back()} />
      <View style={{ gap: 8, marginTop: espacio.s }}>
        <Titulo>Agregar medicamento</Titulo>
        <Secundario>Copie los datos de su receta. Los cambios en su tratamiento los indica su médico.</Secundario>
      </View>

      <Seccion titulo="Medicamento">
        {!elegido && (
          <BuscadorMedicamento lista={medicamentos} yaToma={yaToma} texto={texto} onTexto={setTexto} onElegir={elegir} onOtro={escribirOtro} />
        )}
        {elegido === 'otro' && (
          <>
            <Campo etiqueta="Nombre del medicamento" valor={nombre} onCambio={setNombre} sinCorrector />
            <Campo etiqueta="Presentación, por ejemplo 100 mg" valor={presentacion} onCambio={setPresentacion} opcional sinCorrector />
            {repetido && <Aviso>Ya lo toma. Está en su tratamiento.</Aviso>}
          </>
        )}
        {elegido && elegido !== 'otro' && (
          <FilaOpcion titulo={elegido.nombre} detalle={detalleMedicamento(elegido)} elegida onPress={() => setElegido(null)} />
        )}
        {elegido && <Boton variante="texto" texto="Buscar otro" onPress={() => setElegido(null)} />}
      </Seccion>

      <Seccion titulo="Cantidad en cada toma">
        <Selector
          texto={`${cantidadTexto} ${plural}`}
          etiquetaMenos="Menos"
          etiquetaMas="Más"
          sinMenos={cantidad <= 0.5}
          onMenos={() => setCantidad(Math.max(0.5, cantidad - 0.5))}
          onMas={() => setCantidad(cantidad + 0.5)}
        />
        <Cuadricula
          columnas={3}
          opciones={unidades.map((u) => ({ valor: u.codigo, texto: u.etiqueta }))}
          elegidas={[unidad]}
          onCambio={([u]) => setUnidad(u)}
        />
      </Seccion>

      <Seccion titulo="¿A qué horas la toma?" nota="Puede elegir varias. Le recordaremos a cada hora.">
        <Cuadricula
          varias
          opciones={HORAS_MEDICAMENTO.map((h) => ({ valor: h, texto: horaLegible(h).replace(':00', '') }))}
          elegidas={horas}
          onCambio={setHoras}
        />
      </Seccion>

      <View style={{ marginTop: 'auto', paddingTop: espacio.xl, gap: 12 }}>
        <Boton texto="Guardar" icono="check" onPress={guardar} deshabilitado={!listo || !horas.length || guardando} />
      </View>
    </Pantalla>
  );
}
