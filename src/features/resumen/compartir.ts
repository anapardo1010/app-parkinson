import { Directory, File, Paths } from 'expo-file-system';
import { printToFileAsync } from 'expo-print';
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
  /** Borra los PDF que hayan quedado: la app pudo cerrarse mientras se compartía y el `finally` no corrió. */
  limpiar: () => void;
};

export const AVISO_SALUD = 'Este documento tiene datos de su salud. Compártalo solo con su médico.';

export async function compartirCon(dep: Dependencias, r: ResumenConsulta, nota: string | null, generado = new Date()) {
  if (!(await dep.preguntar('Enviar como PDF', AVISO_SALUD, 'Enviar', 'Cancelar'))) return;
  dep.limpiar();
  const uri = await dep.imprimir(htmlDelResumen(r, nota, generado));
  if (!uri) return;
  try {
    await dep.compartir(uri);
  } finally {
    dep.borrar(uri);
  }
}

/**
 * Vista previa web: expo-print imprime la página completa de la app, así que el resumen se imprime desde un marco
 * oculto, que se quita al cerrar la impresión (o al minuto).
 */
function imprimirEnWeb(html: string) {
  const marco = document.createElement('iframe');
  marco.setAttribute('aria-hidden', 'true');
  marco.style.cssText = 'position:fixed;width:0;height:0;border:0;right:0;bottom:0';
  document.body.appendChild(marco);
  const ventana = marco.contentWindow;
  if (!ventana) return;
  ventana.document.open();
  ventana.document.write(html);
  ventana.document.close();
  const quitar = () => marco.remove();
  ventana.addEventListener('afterprint', quitar);
  setTimeout(quitar, 60000);
  ventana.focus();
  ventana.print();
}

const reales: Dependencias = {
  preguntar,
  imprimir: async (html) => {
    if (Platform.OS === 'web') {
      imprimirEnWeb(html);
      return null;
    }
    return (await printToFileAsync({ html })).uri;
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
  limpiar: limpiarPdfs,
};

/** expo-print guarda cada PDF en cache/Print/ (Android e iOS). Se borra lo que haya quedado de otras veces. */
export function limpiarPdfs() {
  if (Platform.OS === 'web') return;
  try {
    const carpeta = new Directory(Paths.cache, 'Print');
    if (!carpeta.exists) return;
    for (const f of carpeta.list()) if (f instanceof File && f.name.endsWith('.pdf')) f.delete();
  } catch {
    // Si no se puede, se intentará la próxima vez.
  }
}

export const compartirResumen = (r: ResumenConsulta, nota: string | null) => compartirCon(reales, r, nota);
