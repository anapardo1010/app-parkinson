import { Alert, Platform } from 'react-native';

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

/** Pregunta y espera la respuesta. Cierto si la persona aceptó. */
export function preguntar(titulo: string, mensaje: string, aceptar: string, rechazar: string): Promise<boolean> {
  if (Platform.OS === 'web') return Promise.resolve(window.confirm(`${titulo}\n\n${mensaje}`));
  return new Promise((listo) => {
    Alert.alert(titulo, mensaje, [
      { text: rechazar, style: 'cancel', onPress: () => listo(false) },
      { text: aceptar, onPress: () => listo(true) },
    ]);
  });
}
