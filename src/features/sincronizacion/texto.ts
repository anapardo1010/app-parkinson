import type { NombreIcono } from '@/components/Icono';
import type { ResumenCola } from '@/data/repositorio';

/** Cómo se le cuenta a la persona si sus registros ya están guardados en la nube (spec 005c). */

const registros = (n: number) => `${n} ${n === 1 ? 'registro' : 'registros'}`;

export function hace(iso: string, ahora: Date): string {
  const minutos = Math.floor((ahora.getTime() - new Date(iso).getTime()) / 60_000);
  if (minutos < 1) return 'hace un momento';
  const en = (n: number, uno: string, varios: string) => `hace ${n} ${n === 1 ? uno : varios}`;
  if (minutos < 60) return en(minutos, 'minuto', 'minutos');
  if (minutos < 24 * 60) return en(Math.floor(minutos / 60), 'hora', 'horas');
  return en(Math.floor(minutos / (24 * 60)), 'día', 'días');
}

export type EstadoEnPerfil = { icono: NombreIcono; titulo: string; detalle: string };

export function estadoEnPerfil(r: ResumenCola, sesionVencida: boolean, ahora: Date): EstadoEnPerfil {
  const porEnviar = r.pendientes ? `${registros(r.pendientes)} por enviar` : '';
  if (sesionVencida) {
    return { icono: 'equis', titulo: 'Vuelva a entrar con su correo', detalle: `Su sesión venció. ${porEnviar ? `Hay ${porEnviar}. ` : ''}No perderá nada de lo que registró.` };
  }
  if (r.fallidos) {
    return {
      icono: 'equis', titulo: `${registros(r.fallidos)} no se ${r.fallidos === 1 ? 'pudo' : 'pudieron'} guardar`,
      detalle: `Quizá ya no tiene permiso para registrar. Toque para intentar de nuevo.${porEnviar ? ` Además hay ${porEnviar}.` : ''}`,
    };
  }
  if (porEnviar) return { icono: 'reloj', titulo: porEnviar, detalle: 'Se enviarán solos cuando haya internet.' };
  if (!r.ultima) return { icono: 'reloj', titulo: 'Todavía sin conexión', detalle: 'Sus registros se guardarán en la nube cuando haya internet.' };
  return { icono: 'check', titulo: `Todo guardado · ${hace(r.ultima, ahora)}`, detalle: 'Sus registros están seguros aunque cambie de celular.' };
}

const UN_DIA_MS = 24 * 3600_000;

/** En Hoy solo se avisa si algo lleva más de un día sin enviarse. */
export function avisoEnHoy(r: ResumenCola, ahora: Date, sesionVencida = false): string | null {
  if (!r.masAntiguo || ahora.getTime() - new Date(r.masAntiguo).getTime() < UN_DIA_MS) return null;
  if (sesionVencida) return `Hay ${registros(r.pendientes)} sin enviar. Vaya a Perfil y vuelva a entrar con su correo para guardarlos.`;
  return `Hay ${registros(r.pendientes)} sin enviar desde ayer o antes. Conecte su celular a internet para guardarlos.`;
}

export const preguntaAlQuitar = (n: number) => (n === 1
  ? 'Este registro no se pudo guardar en la nube. ¿Quitarlo de este celular?'
  : `Estos ${n} registros no se pudieron guardar en la nube. ¿Quitarlos de este celular?`);

export function avisoAlSalir(r: ResumenCola): string | null {
  const n = r.pendientes + r.fallidos;
  if (!n) return null;
  if (!r.pendientes) return `${registros(n)} no se ${n === 1 ? 'pudo' : 'pudieron'} guardar en la nube. Si sale ahora, se ${n === 1 ? 'perderá' : 'perderán'}.`;
  return `Hay ${registros(n)} sin enviar. Conéctese a internet antes de salir. Si sale ahora, se ${n === 1 ? 'perderá' : 'perderán'}.`;
}
