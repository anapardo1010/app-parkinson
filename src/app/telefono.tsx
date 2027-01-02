import { useEffect, useState } from 'react';
import { View } from 'react-native';
import { router } from 'expo-router';
import { Campo } from '@/components/formulario';
import { Boton, Cuerpo, Enlace, Pantalla, Secundario, Titulo } from '@/components/ui';
import { guardarTelefono, telefonoPropio } from '@/data/repositorio';
import { telefonoLegible } from '@/features/off/telefono';
import { avisar } from '@/lib/avisar';
import { useSesion } from '@/session/Sesion';
import { colores, espacio } from '@/theme';

/**
 * Teléfono de la persona con Parkinson (spec 015). Opcional: si lo escribe, quien la acompaña puede llamarle con un
 * toque desde el aviso de apoyo.
 */
export default function Telefono() {
  const { db, contexto, refrescar } = useSesion();
  const [texto, setTexto] = useState('');
  const [guardando, setGuardando] = useState(false);
  const usuarioId = contexto?.usuarioId;

  useEffect(() => {
    if (db && usuarioId) telefonoPropio(db, usuarioId).then((t) => setTexto(t ? telefonoLegible(t) : ''), () => {});
  }, [db, usuarioId]);
  if (!contexto) return null;

  const volver = () => (router.canGoBack() ? router.back() : router.replace('/perfil'));
  const guardar = async () => {
    if (!db || guardando) return;
    setGuardando(true);
    try {
      await guardarTelefono(db, contexto.usuarioId, texto);
      refrescar();
      volver();
    } catch (e) {
      avisar('Revise el teléfono', e instanceof Error ? e.message : 'No se pudo guardar.');
    } finally {
      setGuardando(false);
    }
  };

  return (
    <Pantalla sinPestanas>
      <Enlace texto="Perfil" icono="atras" onPress={volver} />
      <View style={{ gap: espacio.s, marginTop: espacio.m, marginBottom: espacio.l }}>
        <Titulo>Su teléfono</Titulo>
        <Cuerpo style={{ color: colores.textoSecundario }}>
          Cuando registre que está en off, sus acompañantes podrán llamarle con un toque desde el aviso.
        </Cuerpo>
      </View>
      <Campo etiqueta="Teléfono" valor={texto} onCambio={setTexto} opcional teclado="phone-pad" />
      <Secundario style={{ marginTop: espacio.s, fontSize: 16 }}>
        Solo lo ven las personas que le acompañan. Para quitarlo, borre el número y guarde.
      </Secundario>
      <View style={{ marginTop: 'auto', paddingTop: espacio.xl }}>
        <Boton texto={guardando ? 'Guardando…' : 'Guardar'} icono="check" deshabilitado={guardando} onPress={guardar} />
      </View>
    </Pantalla>
  );
}
