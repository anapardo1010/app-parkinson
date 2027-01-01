import { useEffect, useState } from 'react';

const PAUSA_MS = 1000;

/**
 * Falso durante un segundo cada vez que cambia `clave`. Para un botón que aparece donde estaba otro: con temblor, un
 * segundo toque lo activaría sin querer.
 */
export function usePausa(clave: string): boolean {
  const [lista, setLista] = useState<string | null>(null);
  useEffect(() => {
    const reloj = setTimeout(() => setLista(clave), PAUSA_MS);
    return () => clearTimeout(reloj);
  }, [clave]);
  return lista === clave;
}
