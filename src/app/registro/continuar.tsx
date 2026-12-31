import { useEffect, useState } from 'react';
import { ActivityIndicator, View } from 'react-native';
import { Redirect } from 'expo-router';
import { Boton, Cuerpo, Pantalla, Titulo } from '@/components/ui';
import { MensajeError } from '@/components/registro';
import { obtenerNube } from '@/data/nube/cliente';
import { buscarCuenta } from '@/data/nube/cuenta';
import { ErrorAcceso, ErrorNube, MENSAJES } from '@/data/nube/errores';
import { useRegistro } from '@/features/registro/borrador';
import { irSinRegreso } from '@/features/registro/navegar';
import { siguientePaso } from '@/features/registro/pasos';
import { useSesion } from '@/session/Sesion';
import { colores, espacio } from '@/theme';

/**
 * La app abrió con el correo ya confirmado pero sin la cuenta en este celular (reinstalación, o se cerró a medio
 * registro). Se pregunta a la nube: si la cuenta existe, entra; si no, sigue el registro.
 */
export default function Continuar() {
  const { authId, activar, salir } = useSesion();
  const { rol } = useRegistro();
  const [error, setError] = useState<ErrorAcceso | null>(null);

  const [intento, setIntento] = useState(0);

  useEffect(() => {
    if (!authId) return;
    let vigente = true;
    (async () => {
      try {
        const cuenta = await buscarCuenta(obtenerNube(), authId);
        if (!vigente) return;
        const ctx = cuenta ? await activar(cuenta) : null;
        irSinRegreso(siguientePaso({ hayCuenta: !!cuenta, pacientes: ctx?.pacientes.length ?? 0, rol }));
      } catch (e) {
        if (vigente) setError(e instanceof ErrorNube ? e.tipo : 'desconocido');
      }
    })();
    return () => {
      vigente = false;
    };
  }, [authId, activar, rol, intento]);

  const intentar = () => {
    setError(null);
    setIntento((n) => n + 1);
  };

  if (!authId) return <Redirect href="/bienvenida" />;

  return (
    <Pantalla sinPestanas>
      <View style={{ flex: 1, justifyContent: 'center', gap: espacio.l }}>
        <Titulo>{error ? 'No pudimos entrar' : 'Buscando su cuenta'}</Titulo>
        {error ? (
          <>
            <MensajeError {...MENSAJES[error]} />
            {error !== 'cuenta_bloqueada' && <Boton texto="Intentar de nuevo" onPress={intentar} />}
            <Boton texto="Cerrar sesión" variante="texto" onPress={async () => { await salir(); irSinRegreso('/bienvenida'); }} />
          </>
        ) : (
          <>
            <ActivityIndicator color={colores.coralBoton} size="large" />
            <Cuerpo style={{ color: colores.textoSecundario }}>Un momento, por favor.</Cuerpo>
          </>
        )}
      </View>
    </Pantalla>
  );
}
