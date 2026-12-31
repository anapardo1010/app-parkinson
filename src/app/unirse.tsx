import { useState } from 'react';
import { Text, TextInput, View } from 'react-native';
import { Redirect, router } from 'expo-router';
import { Boton, Cuerpo, Enlace, Etiqueta, Pantalla, Secundario, Titulo } from '@/components/ui';
import { MensajeError } from '@/components/registro';
import { obtenerNube } from '@/data/nube/cliente';
import { buscarCuenta, canjearCodigo, MENSAJES_CANJE, ResultadoCanje } from '@/data/nube/cuenta';
import { ErrorNube, MENSAJES } from '@/data/nube/errores';
import { irSinRegreso } from '@/features/registro/navegar';
import { useSesion } from '@/session/Sesion';
import { colores, espacio, fuentes } from '@/theme';

/**
 * El acompañante escribe el código que le compartió la persona. El servidor revisa la huella del código,
 * su vigencia (48 h) y que no se haya usado (`canjear_invitacion`, spec 005a).
 */
export default function Unirse() {
  const { contexto, activar, elegirPaciente, salir } = useSesion();
  const [codigo, setCodigo] = useState('');
  const [error, setError] = useState<Exclude<ResultadoCanje, 'ok'> | null>(null);
  const [ocupado, setOcupado] = useState(false);
  const [unido, setUnido] = useState<string | null>(null);

  if (!contexto) return <Redirect href="/bienvenida" />;
  const limpio = codigo.replace(/[^A-Za-z0-9]/g, '');

  const continuar = async () => {
    if (ocupado || limpio.length < 6) return;
    setOcupado(true);
    setError(null);
    try {
      const nube = obtenerNube();
      const r = await canjearCodigo(nube, codigo);
      if (r.resultado !== 'ok' || !r.pacienteId) return setError(r.resultado === 'ok' ? 'desconocido' : r.resultado);
      const cuenta = await buscarCuenta(nube, contexto.usuarioId);
      const ctx = cuenta ? await activar(cuenta) : null;
      const acceso = ctx?.pacientes.find((p) => p.pacienteId === r.pacienteId);
      if (!acceso) return setError('desconocido');
      elegirPaciente(acceso.pacienteId);
      setUnido(acceso.nombre);
    } catch (e) {
      setError(e instanceof ErrorNube && e.tipo === 'sin_internet' ? 'sin_internet' : 'desconocido');
    } finally {
      setOcupado(false);
    }
  };

  if (unido) {
    return (
      <Pantalla sinPestanas>
        <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', gap: 12 }}>
          <View style={{ width: 88, height: 88, borderRadius: 44, backgroundColor: colores.coralTenue, alignItems: 'center', justifyContent: 'center', marginBottom: 8 }}>
            <Text style={{ fontFamily: fuentes.titulo, fontSize: 36, color: colores.coralTexto }}>{unido[0]}</Text>
          </View>
          <Etiqueta>Listo, ahora acompaña a</Etiqueta>
          <Titulo style={{ fontSize: 34, textAlign: 'center' }}>{unido}</Titulo>
          <Cuerpo style={{ textAlign: 'center', color: colores.textoSecundario, maxWidth: 310 }}>
            {`${unido} decide qué puede ver y registrar usted, y puede cambiarlo cuando quiera.`}
          </Cuerpo>
        </View>
        <Boton texto="Continuar" onPress={() => irSinRegreso('/registro/bajando')} />
      </Pantalla>
    );
  }

  return (
    <Pantalla sinPestanas>
      {contexto.pacientes.length ? (
        <Enlace texto="Atrás" icono="atras" onPress={() => router.back()} />
      ) : (
        <Enlace texto="Cerrar sesión" onPress={async () => { await salir(); irSinRegreso('/bienvenida'); }} />
      )}
      <View style={{ gap: 10, marginTop: espacio.l }}>
        <Titulo>Escriba el código que le compartió la persona</Titulo>
        <Cuerpo style={{ color: colores.textoSecundario }}>
          La persona que acompaña lo encuentra en su app, en Perfil › Acompañantes. Dura 48 horas.
        </Cuerpo>
      </View>
      <View style={{ gap: 8, marginTop: espacio.xl }}>
        <Etiqueta nativeID="etiqueta-codigo">Código de invitación</Etiqueta>
        <TextInput
          accessibilityLabelledBy="etiqueta-codigo"
          accessibilityLabel="Código de invitación"
          value={codigo}
          onChangeText={(t) => { setCodigo(t.toUpperCase()); setError(null); }}
          placeholder="ABC 234"
          placeholderTextColor="#A8A29A"
          autoCapitalize="characters"
          autoCorrect={false}
          maxLength={9}
          style={{
            minHeight: 64, borderWidth: 1.5, borderColor: colores.bordeFuerte, borderRadius: 14, backgroundColor: colores.blanco,
            paddingHorizontal: 18, fontFamily: fuentes.textoFuerte, fontSize: 28, letterSpacing: 6, color: colores.texto,
          }}
        />
        <Secundario style={{ fontSize: 16 }}>Son 6 letras y números. No importan los espacios.</Secundario>
      </View>
      {error && (
        <View style={{ marginTop: espacio.l }}>
          <MensajeError titulo={error === 'sin_internet' ? MENSAJES.sin_internet.titulo : 'No pudimos unirle'} texto={MENSAJES_CANJE[error]} />
        </View>
      )}
      <View style={{ marginTop: 'auto', paddingTop: espacio.xl }}>
        <Boton texto={ocupado ? 'Revisando…' : 'Continuar'} onPress={continuar} deshabilitado={ocupado || limpio.length < 6} />
      </View>
    </Pantalla>
  );
}
