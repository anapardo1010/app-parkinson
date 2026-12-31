import { useEffect, useState } from 'react';
import { View } from 'react-native';
import { Redirect, router } from 'expo-router';
import { Boton, Cuerpo, Enlace, Etiqueta, Pantalla, Secundario, Titulo } from '@/components/ui';
import { CampoCodigo, MensajeError } from '@/components/registro';
import { confirmarCodigo, ESPERA_REENVIO_S, pedirCodigo } from '@/data/nube/acceso';
import { obtenerNube } from '@/data/nube/cliente';
import { buscarCuenta, cerrarSesionNube } from '@/data/nube/cuenta';
import { ErrorAcceso, ErrorNube, MENSAJES } from '@/data/nube/errores';
import { useRegistro } from '@/features/registro/borrador';
import { irSinRegreso } from '@/features/registro/navegar';
import { necesitaVerificar, siguientePaso } from '@/features/registro/pasos';
import { useSesion } from '@/session/Sesion';
import { colores, espacio } from '@/theme';

/** Paso 4: el código que llegó por correo. Si la cuenta ya existe, entra; si no, sigue el registro. */
export default function Codigo() {
  const { activar, confirmarCorreo, authId, correoSesion, contexto } = useSesion();
  const { correo, enviadoEn, rol, cambiar } = useRegistro();
  const [codigo, setCodigo] = useState('');
  const [error, setError] = useState<ErrorAcceso | null>(null);
  const [ocupado, setOcupado] = useState(false);
  const [ahora, setAhora] = useState(Date.now());

  useEffect(() => {
    const t = setInterval(() => setAhora(Date.now()), 1000);
    return () => clearInterval(t);
  }, []);

  if (!correo || !enviadoEn) return <Redirect href="/bienvenida" />;
  const espera = Math.max(0, ESPERA_REENVIO_S - Math.floor((ahora - enviadoEn) / 1000));

  const entrar = async () => {
    if (ocupado || codigo.length < 6) return;
    setOcupado(true);
    setError(null);
    try {
      const nube = obtenerNube();
      let id = authId;
      // Si el código ya se confirmó y después falló la red, no se vuelve a verificar (Supabase ya lo gastó).
      if (!id || necesitaVerificar({ authId, correoSesion }, correo)) {
        const r = await confirmarCodigo(nube, correo, codigo, enviadoEn);
        if (!r.ok) return setError(r.error);
        // Volvía a entrar porque venció su sesión: con otra cuenta se perdería lo que falta enviar.
        if (contexto && contexto.usuarioId !== r.authId) {
          await cerrarSesionNube(nube);
          return setError('otra_cuenta');
        }
        confirmarCorreo(r.authId, r.correo);
        id = r.authId;
      }
      const cuenta = await buscarCuenta(nube, id);
      const ctx = cuenta ? await activar(cuenta) : null;
      // Correo nuevo (o registro a medias): falta elegir quién usa la app, el aviso y el nombre.
      const ruta = siguientePaso({ hayCuenta: !!cuenta, pacientes: ctx?.pacientes.length ?? 0, rol });
      if (cuenta) irSinRegreso(ruta);
      else router.replace(ruta as never);
    } catch (e) {
      setError(e instanceof ErrorNube ? e.tipo : 'desconocido');
    } finally {
      setOcupado(false);
    }
  };

  const reenviar = async () => {
    setError(null);
    setCodigo('');
    const r = await pedirCodigo(obtenerNube(), correo);
    if (!r.ok) return setError(r.error);
    cambiar({ enviadoEn: Date.now() });
  };

  return (
    <Pantalla sinPestanas>
      <Enlace texto="Cambiar correo" icono="atras" onPress={() => router.back()} />
      <View style={{ gap: 10, marginTop: espacio.l }}>
        <Titulo>Escriba el código</Titulo>
        <Cuerpo style={{ color: colores.textoSecundario }}>
          {`Le enviamos un código de 6 números a ${correo}. Vence en 10 minutos.`}
        </Cuerpo>
      </View>
      <View style={{ gap: 8, marginTop: espacio.xl }}>
        <Etiqueta nativeID="etiqueta-codigo">Código</Etiqueta>
        <CampoCodigo nativeID="campo-codigo" valor={codigo} onCambio={(c) => { setCodigo(c); setError(null); }} />
        <Secundario style={{ fontSize: 16 }}>Si no lo ve, revise la carpeta de correo no deseado.</Secundario>
      </View>
      {error && (
        <View style={{ marginTop: espacio.l }}>
          <MensajeError {...MENSAJES[error]} />
        </View>
      )}
      <View style={{ marginTop: 'auto', paddingTop: espacio.xl, gap: espacio.s }}>
        <Boton texto={ocupado ? 'Revisando…' : 'Entrar'} onPress={entrar} deshabilitado={ocupado || codigo.length < 6} />
        <Boton
          texto={espera > 0 ? `Reenviar código en ${espera} s` : 'Reenviar código'}
          variante="texto"
          onPress={reenviar}
          deshabilitado={espera > 0}
        />
      </View>
    </Pantalla>
  );
}
