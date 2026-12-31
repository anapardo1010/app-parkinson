/** En la versión web la sesión queda en localStorage del navegador (SecureStore no existe en web). */
export const almacenamiento = {
  async getItem(nombre: string): Promise<string | null> {
    try {
      return localStorage.getItem(nombre);
    } catch {
      return null;
    }
  },
  async setItem(nombre: string, valor: string): Promise<void> {
    try {
      localStorage.setItem(nombre, valor);
    } catch {
      // Sin almacenamiento: la sesión dura mientras la página esté abierta.
    }
  },
  async removeItem(nombre: string): Promise<void> {
    try {
      localStorage.removeItem(nombre);
    } catch {
      // nada que borrar
    }
  },
};
