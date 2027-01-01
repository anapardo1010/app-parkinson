import { File } from 'expo-file-system';
import * as Print from 'expo-print';
import * as Sharing from 'expo-sharing';
import { Platform } from 'react-native';
import { preguntar } from '@/lib/avisar';
import type { ResumenConsulta } from './calculo';
import { htmlDelResumen } from './pdf';

/**
 * "Enviar como PDF" (spec 006). El PDF se arma en el celular, sin internet, y se borra en cuanto termina el menú de
 * compartir (también si la persona lo cierra sin elegir o si algo falla): no queda ninguna copia con datos de salud.
 * shareAsync termina cuando la persona vuelve a la app (Android) o cuando se cierra el menú (iOS).
 */
export type Dependencias = {
  preguntar: (titulo: string, mensaje: string, aceptar: string, rechazar: string) => Promise<boolean>;
  /** El archivo que se armó, o null si no queda archivo (en web se abre la impresión del navegador). */
  imprimir: (html: string) => Promise<string | null>;
  compartir: (uri: string) => Promise<void>;
  borrar: (uri: string) => void;
};

export const AVISO_SALUD = 'Este documento tiene datos de su salud. Compártalo solo con su médico.';

export async function compartirCon(dep: Dependencias, r: ResumenConsulta, nota: string | null, generado = new Date()) {
  if (!(await dep.preguntar('Enviar como PDF', AVISO_SALUD, 'Enviar', 'Cancelar'))) return;
  const uri = await dep.imprimir(htmlDelResumen(r, nota, generado));
  if (!uri) return;
  try {
    await dep.compartir(uri);
  } finally {
    dep.borrar(uri);
  }
}

const reales: Dependencias = {
  preguntar,
  imprimir: async (html) => {
    if (Platform.OS === 'web') {
      await Print.printAsync({ html });
      return null;
    }
    return (await Print.printToFileAsync({ html })).uri;
  },
  compartir: async (uri) => {
    if (!(await Sharing.isAvailableAsync())) throw new Error('Este celular no permite compartir archivos.');
    await Sharing.shareAsync(uri, { mimeType: 'application/pdf', UTI: 'com.adobe.pdf', dialogTitle: 'Enviar resumen' });
  },
  borrar: (uri) => {
    try {
      const archivo = new File(uri);
      if (archivo.exists) archivo.delete();
    } catch {
      // Queda en la memoria temporal de la app, que el sistema vacía; nunca se respalda en la nube.
    }
  },
};

export const compartirResumen = (r: ResumenConsulta, nota: string | null) => compartirCon(reales, r, nota);
