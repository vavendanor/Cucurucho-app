import AsyncStorage from '@react-native-async-storage/async-storage';
import { createClient } from '@supabase/supabase-js';
import { AppState, Platform } from 'react-native';

const url = process.env.EXPO_PUBLIC_SUPABASE_URL ?? '';
const clave = process.env.EXPO_PUBLIC_SUPABASE_KEY ?? '';
export const configurada = !!url && !!clave;
export const sb = createClient(url || 'https://sin-configurar.invalid', clave || 'sin-configurar', {
  auth: { storage: AsyncStorage, autoRefreshToken: true, persistSession: true, detectSessionInUrl: false },
});
if (Platform.OS !== 'web') AppState.addEventListener('change', (s) => (s === 'active' ? sb.auth.startAutoRefresh() : sb.auth.stopAutoRefresh()));

const TRADUCCIONES: [RegExp, string][] = [
  [/invalid login/i, 'El correo o la contraseña no coinciden.'],
  [/already registered/i, 'Ese correo ya tiene cuenta. Elige "Ya tengo cuenta".'],
  [/not confirmed/i, 'Falta confirmar tu correo. Busca el mensaje en tu bandeja de entrada.'],
  [/password should|weak password/i, 'La contraseña necesita al menos 6 caracteres.'],
  [/validate email|invalid.*email|email.*invalid/i, 'Revisa el correo, parece incompleto.'],
  [/rate limit|too many/i, 'Demasiados intentos. Espera unos minutos.'],
  [/anonymous sign-ins/i, 'Falta activar la entrada de niños en Supabase (Anonymous sign-ins).'],
  [/fetch|network|timeout/i, 'Sin conexión. Revisa el internet e intenta otra vez.'],
];
export const mensaje = (e: unknown) => {
  const m = (e as { message?: string })?.message ?? String(e);
  return TRADUCCIONES.find(([r]) => r.test(m))?.[1] ?? m;
};
export async function rpc<T = unknown>(nombre: string, args: Record<string, unknown> = {}) {
  const { data, error } = await sb.rpc(nombre, args);
  if (error) throw new Error(mensaje(error));
  return data as T;
}
