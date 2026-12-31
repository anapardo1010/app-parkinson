import { useState } from 'react';
import { View } from 'react-native';
import { Redirect } from 'expo-router';
import { Boton, Cuerpo, Pantalla, Titulo } from '@/components/ui';
import { Campo } from '@/components/formulario';
import { MensajeError } from '@/components/registro';
import { obtenerNube } from '@/data/nube/cliente';
import { crearCuenta } from '@/data/nube/cuenta';
import { ErrorAcceso, ErrorNube, MENSAJES } from '@/data/nube/errores';
import { useRegistro } from '@/features/registro/borrador';
import { irSinRegreso } from '@/features/registro/navegar';
import { useSesion } from '@/session/Sesion';
import { colores, espacio } from '@/theme';

/** Último paso del registro: cómo llamar a la persona. Aquí se crea la cuenta en la nube. */
export default function Nombre() {
  const { authId, correoSesion, activar, contexto } = useSesion();
  const { rol, aviso, investigacion, aceptadoEn, correo, reiniciar } = useRegistro();
  const [nombre, setNombre] = useState('');
  const [error, setError] = useState<ErrorAcceso | null>(null);
  const [guardando, setGuardando] = useState(false);

  if (contexto) return null; // ya entró: la navegación está en camino
  if (!authId || !rol) return <Redirect href="/" />;
  if (!aviso || !aceptadoEn) return <Redirect href="/consentimiento" />;

  const continuar = async () => {
    if (guardando || !nombre.trim()) return;
    setGuardando(true);
    setError(null);
    try {
      const cuenta = await crearCuenta(obtenerNube(), {
        authId, correo: correoSesion ?? correo ?? '', nombre: nombre.trim(), rol, aviso, investigacion, aceptadoEn,
      });
      await activar(cuenta);
      irSinRegreso(rol === 'paciente' ? '/cuestionario/perfil-inicial?inicio=1' : '/unirse');
      reiniciar();
    } catch (e) {
      setError(e instanceof ErrorNube ? e.tipo : 'desconocido');
    } finally {
      setGuardando(false);
    }
  };

  return (
    <Pantalla sinPestanas>
      <View style={{ gap: 10, marginTop: espacio.l }}>
        <Titulo>¿Cómo le gusta que le llamen?</Titulo>
        <Cuerpo style={{ color: colores.textoSecundario }}>
          {rol === 'paciente'
            ? 'Así le saludaremos en la app. Sus acompañantes también verán este nombre.'
            : 'Así le verá la persona que acompaña.'}
        </Cuerpo>
      </View>
      <View style={{ marginTop: espacio.xl }}>
        <Campo etiqueta="Nombre" valor={nombre} onCambio={(t) => { setNombre(t); setError(null); }} />
      </View>
      {error && (
        <View style={{ marginTop: espacio.l }}>
          <MensajeError {...MENSAJES[error]} />
        </View>
      )}
      <View style={{ marginTop: 'auto', paddingTop: espacio.xl }}>
        <Boton texto={guardando ? 'Guardando…' : 'Continuar'} onPress={continuar} deshabilitado={guardando || !nombre.trim()} />
      </View>
    </Pantalla>
  );
}
