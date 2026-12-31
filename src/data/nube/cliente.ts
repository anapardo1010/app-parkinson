import { AppState, Platform } from 'react-native';
import { createClient, SupabaseClient } from '@supabase/supabase-js';
import { almacenamiento } from './almacenamiento';

/**
 * Cliente de Supabase (spec 005b). Usa la llave **publicable** (`sb_publishable_…`) de `.env.local`.
 * La llave service_role (o secret) nunca va en la app.
 */
const LIMITE_MS = 20_000;

/** Con mala señal una petición puede quedarse colgada; sin límite detendría la sincronización (spec 005c). */
const fetchConLimite: typeof fetch = async (recurso, opciones) => {
  const control = new AbortController();
  const reloj = setTimeout(() => control.abort(), LIMITE_MS);
  try {
    return await fetch(recurso, { ...opciones, signal: opciones?.signal ?? control.signal });
  } finally {
    clearTimeout(reloj);
  }
};

let cliente: SupabaseClient | null = null;

export const nubeConfigurada = () => !!process.env.EXPO_PUBLIC_SUPABASE_URL && !!process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY;

export function obtenerNube(): SupabaseClient {
  if (cliente) return cliente;
  const url = process.env.EXPO_PUBLIC_SUPABASE_URL;
  const llave = process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !llave) throw new Error('Falta configurar Supabase (.env.local)');
  cliente = createClient(url, llave, {
    auth: { storage: almacenamiento, autoRefreshToken: true, persistSession: true, detectSessionInUrl: false },
    global: { fetch: fetchConLimite },
  });
  // Recomendación de la guía de Expo: renovar la sesión solo mientras la app está al frente.
  if (Platform.OS !== 'web') {
    const nube = cliente;
    AppState.addEventListener('change', (estado) => {
      if (estado === 'active') nube.auth.startAutoRefresh();
      else nube.auth.stopAutoRefresh();
    });
  }
  return cliente;
}
