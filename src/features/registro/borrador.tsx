import { createContext, ReactNode, useCallback, useContext, useMemo, useState } from 'react';

/** Lo que la persona va eligiendo durante el registro (solo en memoria, hasta crear la cuenta). */
export type Borrador = {
  rol: 'paciente' | 'acompanante' | null;
  correo: string | null;
  /** Cuándo se envió el último código (ms), para el reenvío y para saber si venció. */
  enviadoEn: number | null;
  aviso: boolean;
  investigacion: boolean;
  /** Cuándo tocó "Continuar" en el aviso de privacidad (ISO con zona). */
  aceptadoEn: string | null;
};

const VACIO: Borrador = { rol: null, correo: null, enviadoEn: null, aviso: false, investigacion: false, aceptadoEn: null };

type Valor = Borrador & { cambiar: (parcial: Partial<Borrador>) => void; reiniciar: () => void };

const Contexto = createContext<Valor | null>(null);

export function ProveedorRegistro({ children }: { children: ReactNode }) {
  const [borrador, setBorrador] = useState<Borrador>(VACIO);
  const cambiar = useCallback((parcial: Partial<Borrador>) => setBorrador((b) => ({ ...b, ...parcial })), []);
  const reiniciar = useCallback(() => setBorrador(VACIO), []);
  const valor = useMemo(() => ({ ...borrador, cambiar, reiniciar }), [borrador, cambiar, reiniciar]);
  return <Contexto.Provider value={valor}>{children}</Contexto.Provider>;
}

export function useRegistro() {
  const v = useContext(Contexto);
  if (!v) throw new Error('useRegistro debe usarse dentro de ProveedorRegistro');
  return v;
}
