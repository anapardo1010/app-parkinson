import { useState } from 'react';
import { View } from 'react-native';
import { router } from 'expo-router';
import { Boton, Cuerpo, Enlace, Etiqueta, Pantalla, Secundario, Titulo } from '@/components/ui';
import { CampoCorreo, MensajeError } from '@/components/registro';
import { correoValido, normalizarCorreo, pedirCodigo } from '@/data/nube/acceso';
import { obtenerNube } from '@/data/nube/cliente';
import { ErrorAcceso, MENSAJES } from '@/data/nube/errores';
import { useRegistro } from '@/features/registro/borrador';
import { colores, espacio } from '@/theme';

/** Paso 3 del registro (y primer paso de "Ya tengo cuenta"): el correo al que llega el código. */
export default function Correo() {
  const { correo: anterior, rol, cambiar } = useRegistro();
  const [correo, setCorreo] = useState(anterior ?? '');
  const [error, setError] = useState<ErrorAcceso | null>(null);
  const [enviando, setEnviando] = useState(false);

  const enviar = async () => {
    if (enviando) return;
    if (!correoValido(correo)) return setError('correo_invalido');
    setEnviando(true);
    setError(null);
    try {
      const r = await pedirCodigo(obtenerNube(), correo);
      if (!r.ok) return setError(r.error);
      cambiar({ correo: normalizarCorreo(correo), enviadoEn: Date.now() });
      router.push('/registro/codigo');
    } catch {
      setError('desconocido'); // falta configurar Supabase (.env.local)
    } finally {
      setEnviando(false);
    }
  };

  return (
    <Pantalla sinPestanas>
      <Enlace texto="Atrás" icono="atras" onPress={() => router.back()} />
      <View style={{ gap: 10, marginTop: espacio.l }}>
        <Titulo>{rol ? 'Su correo' : 'Entrar con su correo'}</Titulo>
        <Cuerpo style={{ color: colores.textoSecundario }}>
          Le enviaremos un código de 6 números. No necesita contraseña.
        </Cuerpo>
      </View>
      <View style={{ gap: 8, marginTop: espacio.xl }}>
        <Etiqueta>Correo electrónico</Etiqueta>
        <CampoCorreo valor={correo} onCambio={(t) => { setCorreo(t); setError(null); }} onEnviar={enviar} />
        <Secundario style={{ fontSize: 16 }}>Solo lo usamos para que usted entre a la app.</Secundario>
      </View>
      {error && (
        <View style={{ marginTop: espacio.l }}>
          <MensajeError {...MENSAJES[error]} />
        </View>
      )}
      <View style={{ marginTop: 'auto', paddingTop: espacio.xl }}>
        <Boton texto={enviando ? 'Enviando…' : 'Enviar código'} onPress={enviar} deshabilitado={enviando || !correo.trim()} />
      </View>
    </Pantalla>
  );
}
