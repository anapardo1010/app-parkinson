import { useEffect, useState } from 'react';
import { View } from 'react-native';
import { router } from 'expo-router';
import { InsigniaQuien } from '@/components/Encabezado';
import { Campo, FilaOpcion } from '@/components/formulario';
import { Aviso, Boton, Cuerpo, Enlace, Etiqueta, Pantalla, Secundario, Titulo } from '@/components/ui';
import { datosDelResumen, guardarNotaConsulta, MAXIMO_NOTA } from '@/data/repositorio';
import { armarResumen, OpcionPeriodo } from '@/features/resumen/calculo';
import { compartirResumen, limpiarPdfs } from '@/features/resumen/compartir';
import { avisar } from '@/lib/avisar';
import { fechaHoraISO } from '@/lib/fechas';
import { useDatos, useSesion } from '@/session/Sesion';
import { colores, espacio } from '@/theme';

/**
 * Resumen para la consulta (spec 006): para enseñárselo al médico. Solo cuenta lo registrado, sin interpretarlo.
 * Lo abre quien puede ver; las notas las escribe quien puede registrar.
 */
export default function Resumen() {
  const { db, contexto, acceso } = useSesion();
  const [opcion, setOpcion] = useState<OpcionPeriodo | null>(null);
  const [guardadas, setGuardadas] = useState(0);
  /** Lo que la persona escribió y aún no guarda; null = se muestran las notas guardadas. */
  const [escrita, setEscrita] = useState<string | null>(null);
  const datos = useDatos((base, u, p) => datosDelResumen(base, u, p, opcion), [opcion, guardadas]);
  // Un PDF que quedó porque la app se cerró mientras se compartía no espera al siguiente envío.
  useEffect(limpiarPdfs, []);

  if (!acceso || !datos) return null;
  const esPaciente = acceso.rol === 'paciente';
  const resumen = armarResumen(datos, fechaHoraISO(new Date()));
  const periodos: { valor: OpcionPeriodo; texto: string }[] = [
    { valor: 'semana', texto: 'Últimos 7 días' },
    { valor: 'mes', texto: 'Últimos 30 días' },
    ...(datos.ultimaCita ? [{ valor: 'cita' as const, texto: esPaciente ? 'Desde mi última cita' : 'Desde la última cita' }] : []),
  ];
  const nota = escrita ?? datos.nota ?? '';
  const cambio = nota.trim() !== (datos.nota ?? '').trim();

  const guardar = async () => {
    if (!db || !contexto) return;
    try {
      await guardarNotaConsulta(db, contexto.usuarioId, acceso.pacienteId, datos.proximaCita?.id ?? null, nota);
      setEscrita(null);
      setGuardadas((n) => n + 1);
      avisar('Notas guardadas', 'Las verá aquí y en el PDF.');
    } catch (e) {
      avisar('No se guardaron las notas', e instanceof Error ? e.message : 'Intente otra vez.');
    }
  };

  const enviar = async () => {
    try {
      await compartirResumen(resumen, nota);
    } catch (e) {
      avisar('No se pudo enviar', e instanceof Error ? e.message : 'Intente otra vez.');
    }
  };

  return (
    <Pantalla sinPestanas>
      <Enlace texto="Regresar" icono="atras" onPress={() => router.back()} />
      <View style={{ gap: 8, marginTop: espacio.s }}>
        <InsigniaQuien />
        <Titulo style={{ fontSize: 30 }}>{esPaciente ? 'Resumen para mi consulta' : `Resumen para la consulta de ${acceso.nombre}`}</Titulo>
        <Secundario>{resumen.periodo}</Secundario>
      </View>

      <View accessibilityRole="radiogroup" style={{ gap: 10, marginTop: espacio.m }}>
        {periodos.map((p) => (
          <FilaOpcion key={p.valor} titulo={p.texto} elegida={datos.periodo.opcion === p.valor} onPress={() => setOpcion(p.valor)} />
        ))}
      </View>

      {resumen.secciones.map((s) => (
        <View key={s.titulo} style={{ gap: 6, marginTop: espacio.l, paddingTop: espacio.l, borderTopWidth: 1, borderColor: colores.borde }}>
          <Etiqueta>{s.titulo}</Etiqueta>
          {s.lineas.map((l, i) => (
            <Cuerpo key={`${s.titulo}-${i}`}>{l}</Cuerpo>
          ))}
        </View>
      ))}

      <View style={{ gap: 10, marginTop: espacio.l, paddingTop: espacio.l, borderTopWidth: 1, borderColor: colores.borde }}>
        <Etiqueta>Notas para el médico</Etiqueta>
        {acceso.puedeRegistrar ? (
          <>
            <Campo
              etiqueta={esPaciente ? 'Lo que quiere preguntar' : 'Lo que quieren preguntar'} valor={nota} onCambio={setEscrita}
              opcional multiline maximo={MAXIMO_NOTA}
            />
            {cambio && <Boton texto="Guardar notas" variante="contorno" onPress={guardar} />}
          </>
        ) : (
          <Cuerpo>{datos.nota?.trim() ? datos.nota : 'Sin notas.'}</Cuerpo>
        )}
      </View>

      <View style={{ gap: 12, marginTop: espacio.xl }}>
        <Boton texto="Enviar como PDF" onPress={enviar} />
        <Aviso>Este resumen solo muestra lo que se registró en la app. No sustituye la revisión de su médico.</Aviso>
      </View>
    </Pantalla>
  );
}
