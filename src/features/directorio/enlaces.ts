import { aFecha, nombreMes } from '@/lib/fechas';

/* ============ Acciones de un contacto del directorio (spec 014) ============ */

/** Marca solo el número: la extensión o la opción se piden al contestar y quedan a la vista en la pantalla. */
export const enlaceLlamar = (telefono: string) => `tel:${telefono.split(/,|ext/i)[0].replace(/[^\d+]/g, '')}`;

export function enlaceMapa(nombre: string, direccion: string, so: string) {
  const q = encodeURIComponent(`${nombre}, ${direccion}`);
  if (so === 'android') return `geo:0,0?q=${q}`;
  if (so === 'ios') return `https://maps.apple.com/?q=${q}`;
  return `https://www.google.com/maps/search/?api=1&query=${q}`;
}

export function textoVerificado(verificadoEn: string | null) {
  if (!verificadoEn) return 'Falta confirmar por teléfono';
  const d = aFecha(verificadoEn);
  return `Verificado el ${d.getDate()} de ${nombreMes(d.getMonth())} de ${d.getFullYear()}`;
}
