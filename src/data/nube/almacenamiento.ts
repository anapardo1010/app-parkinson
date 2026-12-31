import * as SecureStore from 'expo-secure-store';

/**
 * Dónde guarda Supabase la sesión en el celular: SecureStore (Keychain en iOS, Keystore en Android).
 * La sesión mide varios kB y algunas versiones de iOS rechazan valores de más de ~2 kB, así que se guarda en
 * trozos: `clave.n` dice cuántos hay y `clave.0`, `clave.1`… los contienen.
 * La guía de Expo usa expo-sqlite/localStorage, que no cifra; por eso aquí no.
 */
const TAMANO = 1800;

const segura = (clave: string) => clave.replace(/[^A-Za-z0-9._-]/g, '_');

async function quitarTrozos(clave: string) {
  const n = Number(await SecureStore.getItemAsync(`${clave}.n`)) || 0;
  for (let i = 0; i < n; i++) await SecureStore.deleteItemAsync(`${clave}.${i}`);
  await SecureStore.deleteItemAsync(`${clave}.n`);
}

export const almacenamiento = {
  async getItem(nombre: string): Promise<string | null> {
    const clave = segura(nombre);
    const n = Number(await SecureStore.getItemAsync(`${clave}.n`));
    if (!n) return null;
    const trozos: string[] = [];
    for (let i = 0; i < n; i++) {
      const t = await SecureStore.getItemAsync(`${clave}.${i}`);
      if (t === null) return null; // a medio escribir: mejor sin sesión que con una rota
      trozos.push(t);
    }
    return trozos.join('');
  },
  async setItem(nombre: string, valor: string): Promise<void> {
    const clave = segura(nombre);
    await quitarTrozos(clave);
    const n = Math.max(1, Math.ceil(valor.length / TAMANO));
    for (let i = 0; i < n; i++) await SecureStore.setItemAsync(`${clave}.${i}`, valor.slice(i * TAMANO, (i + 1) * TAMANO));
    await SecureStore.setItemAsync(`${clave}.n`, String(n));
  },
  async removeItem(nombre: string): Promise<void> {
    await quitarTrozos(segura(nombre));
  },
};
