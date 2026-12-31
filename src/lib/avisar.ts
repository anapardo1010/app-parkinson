import { Alert, AppState, Platform } from 'react-native';

/** Mensaje simple que funciona en celular y en la vista previa web. */
export function avisar(titulo: string, mensaje: string) {
  if (Platform.OS === 'web') {
    window.alert(`${titulo}\n\n${mensaje}`);
  } else {
    Alert.alert(titulo, mensaje);
  }
}

export function confirmar(titulo: string, mensaje: string, accion: string, alConfirmar: () => void, cancelar = 'Cancelar') {
  if (Platform.OS === 'web') {
    if (window.confirm(`${titulo}\n\n${mensaje}`)) alConfirmar();
  } else {
    Alert.alert(titulo, mensaje, [
      { text: cancelar, style: 'cancel' },
      { text: accion, style: 'destructive', onPress: alConfirmar },
    ]);
  }
}

/** Android no muestra una pregunta hecha con la app en segundo plano: se espera a que la persona vuelva. */
function alFrente(): Promise<void> {
  if (AppState.currentState !== 'background' && AppState.currentState !== 'inactive') return Promise.resolve();
  return new Promise((listo) => {
    const sub = AppState.addEventListener('change', (e) => {
      if (e !== 'active') return;
      sub.remove();
      setTimeout(listo, 300); // que la pantalla termine de volver
    });
  });
}

/** Pregunta y espera la respuesta. Cierto si la persona aceptó; falso si otro mensaje la cerró. */
export async function preguntar(titulo: string, mensaje: string, aceptar: string, rechazar: string): Promise<boolean> {
  if (Platform.OS === 'web') return window.confirm(`${titulo}\n\n${mensaje}`);
  await alFrente();
  return new Promise((listo) => {
    Alert.alert(titulo, mensaje, [
      { text: rechazar, style: 'cancel', onPress: () => listo(false) },
      { text: aceptar, onPress: () => listo(true) },
    ], { onDismiss: () => listo(false) });
  });
}
