import * as Crypto from 'expo-crypto';
import { sha1 } from './sha1';

/** Identificadores UUID para registros nuevos (mismo formato que usará Supabase). */
export const nuevoId = () => Crypto.randomUUID();

/** Huella SHA-256 de un texto; se usa para no guardar los códigos de invitación en claro. */
export const huella = (texto: string) => Crypto.digestStringAsync(Crypto.CryptoDigestAlgorithm.SHA256, texto);

/** UUID v5: el mismo nombre y espacio dan siempre el mismo id. El nombre debe ser ASCII. */
export function uuidV5(nombre: string, espacio: string): string {
  const base = espacio.replace(/-/g, '').match(/../g)!.map((par) => parseInt(par, 16));
  const b = sha1(new Uint8Array([...base, ...Array.from(nombre, (letra) => letra.charCodeAt(0))])).slice(0, 16);
  b[6] = (b[6] & 0x0f) | 0x50;
  b[8] = (b[8] & 0x3f) | 0x80;
  const hex = Array.from(b, (n) => n.toString(16).padStart(2, '0')).join('');
  return [hex.slice(0, 8), hex.slice(8, 12), hex.slice(12, 16), hex.slice(16, 20), hex.slice(20)].join('-');
}

/** Espacio propio de Tulipán para las dosis. No cambiarlo: dos versiones de la app dejarían de coincidir. */
const ESPACIO_DOSIS = 'b0c7f4de-6d0c-4b55-9a53-0f5b1c1e7a05';

/** Id de una dosis programada: dos celulares generan el mismo para el mismo horario y momento (spec 005c). */
export const idDosis = (horarioTomaId: string, fechaHoraProgramada: string) =>
  uuidV5(`${horarioTomaId}|${fechaHoraProgramada}`, ESPACIO_DOSIS);
