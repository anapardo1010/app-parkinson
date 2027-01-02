/**
 * Acceso a datos. Cada función que toca datos de salud verifica primero los permisos con `exigir`
 * (permisos.ts), igual que lo harán las reglas por fila (Row Level Security) en Supabase.
 *
 * Aquí solo se reexportan los módulos por tema. permisos.ts, utilidades.ts y casi todo cola.ts son internos:
 * las pantallas nunca llaman a `exigir` ni escriben la autoría por su cuenta.
 */
export * from './acompanantes';
export * from './arranque';
export * from './consentimientos';
export * from './cuenta';
export { quitarRechazados, reintentarFallidos, resumenCola } from './cola';
export type { ResumenCola } from './cola';
export * from './contenido';
export * from './cuestionarios';
export * from './enCurso';
export * from './directorio';
export * from './dosis';
export * from './off';
export * from './resumen';
export * from './sesion';
export * from './tratamiento';
export * from './vaciado';
