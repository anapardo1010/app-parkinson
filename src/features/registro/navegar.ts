import { router } from 'expo-router';

/**
 * Entra a la app (o sale de ella) quitando las pantallas del registro de la pila: así el botón "atrás" de
 * Android no regresa al registro desde Hoy.
 */
export function irSinRegreso(ruta: string) {
  if (router.canDismiss()) router.dismissAll();
  router.replace(ruta as never);
}
