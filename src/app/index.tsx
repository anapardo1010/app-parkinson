import { Redirect } from 'expo-router';
import { useSesion } from '@/session/Sesion';

/**
 * Punto de entrada: con cuenta, a "Hoy" (o a unirse si es acompañante sin nadie a quien acompañar);
 * con el correo confirmado pero sin la cuenta en este celular, a buscarla en la nube; si no, a la bienvenida.
 */
export default function Inicio() {
  const { lista, contexto, authId } = useSesion();
  if (!lista) return null;
  if (contexto) return <Redirect href={contexto.pacientes.length ? '/hoy' : '/unirse'} />;
  return <Redirect href={authId ? '/registro/continuar' : '/bienvenida'} />;
}
