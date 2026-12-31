import { useEffect, useState } from 'react';
import { ActivityIndicator, View } from 'react-native';
import { Redirect } from 'expo-router';
import { Boton, Cuerpo, Pantalla, Titulo } from '@/components/ui';
import { MensajeError } from '@/components/registro';
import { tratamientoActual } from '@/data/repositorio';
import { irSinRegreso } from '@/features/registro/navegar';
import { programarRecordatorios } from '@/notifications/recordatorios';
import { useSesion } from '@/session/Sesion';
import { colores, espacio } from '@/theme';

/**
 * Primer ingreso en este celular, o alguien nuevo a quien acompañar (spec 005c): espera a que baje todo antes de
 * entrar a Hoy, para que nadie piense que perdió sus datos.
 */
export default function Bajando() {
  const { db, contexto, acceso, avance, sincronizarAhora } = useSesion();
  const [fallo, setFallo] = useState(false);
  const [intento, setIntento] = useState(0);
  const usuarioId = contexto?.usuarioId;
  const pacienteId = acceso?.pacienteId;
  const esPaciente = acceso?.rol === 'paciente';

  useEffect(() => {
    if (!sincronizarAhora || !db || !usuarioId || !pacienteId) return;
    let vigente = true;
    (async () => {
      const { estado } = await sincronizarAhora();
      // Con la cuenta bloqueada o la sesión cerrada, la sesión lleva a la pantalla que toca.
      if (!vigente || estado === 'bloqueada' || estado === 'cancelada') return;
      if (estado !== 'ok') return setFallo(true);
      // Los recordatorios son de cada celular: en uno nuevo hay que programarlos otra vez.
      if (esPaciente) {
        const horas = await tratamientoActual(db, usuarioId, pacienteId).then((t) => t.flatMap((x) => x.horas)).catch(() => []);
        if (horas.length) await programarRecordatorios(pacienteId, horas).catch(() => false);
      }
      if (vigente) irSinRegreso('/');
    })();
    return () => {
      vigente = false;
    };
  }, [sincronizarAhora, db, usuarioId, pacienteId, esPaciente, intento]);

  const intentar = () => {
    setFallo(false);
    setIntento((n) => n + 1);
  };

  if (!contexto || !acceso) return <Redirect href="/" />;

  return (
    <Pantalla sinPestanas>
      <View style={{ flex: 1, justifyContent: 'center', gap: espacio.l }}>
        <Titulo>{fallo ? 'Faltan datos por bajar' : 'Bajando sus datos…'}</Titulo>
        {fallo ? (
          <>
            <MensajeError titulo="No pudimos terminar" texto="Revise su conexión a internet. Lo que ya bajó se conserva." />
            <Boton texto="Intentar de nuevo" onPress={intentar} />
            <Boton texto="Entrar y terminar después" variante="texto" onPress={() => irSinRegreso('/')} />
          </>
        ) : (
          <>
            <ActivityIndicator color={colores.coralBoton} size="large" />
            <Cuerpo accessibilityLiveRegion="polite" style={{ color: colores.textoSecundario }}>
              {avance ? `Paso ${avance.paso} de ${avance.de}: ${avance.nombre}` : 'Un momento, por favor.'}
            </Cuerpo>
          </>
        )}
      </View>
    </Pantalla>
  );
}
