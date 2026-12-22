import { Baloo2_700Bold } from '@expo-google-fonts/baloo-2/700Bold';
import { Baloo2_800ExtraBold } from '@expo-google-fonts/baloo-2/800ExtraBold';
import { Nunito_600SemiBold } from '@expo-google-fonts/nunito/600SemiBold';
import { Nunito_800ExtraBold } from '@expo-google-fonts/nunito/800ExtraBold';
import { useFonts } from 'expo-font';
import { StatusBar } from 'expo-status-bar';
import { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, Text, View } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { ProveedorDatos } from './src/datos';
import { Bienvenida, CrearFamilia, EntrarNino, EntrarTutor } from './src/pantallas/Entrada';
import { PanelNino } from './src/pantallas/Nino';
import { PanelTutor } from './src/pantallas/Tutor';
import { activarPush, desactivarPush } from './src/push';
import { configurada, mensaje, rpc, sb } from './src/supabase';
import { c, f } from './src/tema';
import { Boton, Mensaje, MensajeCtx, T } from './src/ui';

type Vista = 'cargando' | 'bienvenida' | 'entrarTutor' | 'crearFamilia' | 'entrarNino' | 'tutor' | 'nino';

export default function App() {
  const [fuentes] = useFonts({ Baloo2_700Bold, Baloo2_800ExtraBold, Nunito_600SemiBold, Nunito_800ExtraBold });
  return (
    <SafeAreaProvider>
      {!fuentes ? <Espera /> : configurada ? <Raiz /> : <View style={{ flex: 1, justifyContent: 'center', padding: 24 }}><T>Falta conectar Supabase: define EXPO_PUBLIC_SUPABASE_URL y EXPO_PUBLIC_SUPABASE_KEY.</T></View>}
    </SafeAreaProvider>
  );
}
const Espera = () => <View style={{ flex: 1, backgroundColor: c.marca, alignItems: 'center', justifyContent: 'center' }}><ActivityIndicator size="large" color={c.sol} /></View>;

function Raiz() {
  const [vista, setVista] = useState<Vista>('cargando');
  const [fallo, setFallo] = useState<string | null>(null);
  const [aviso, setAviso] = useState<{ texto: string; malo?: boolean } | null>(null);
  const [push, setPush] = useState<boolean | null>(null);
  const avisar = useCallback((texto: string, malo?: boolean) => setAviso({ texto, malo }), []);
  const finAviso = useCallback(() => setAviso(null), []);

  // Decide qué pantalla toca según quién está usando el teléfono.
  const ubicar = useCallback(async () => {
    setFallo(null);
    try {
      const { data: { session } } = await sb.auth.getSession();
      if (!session) return setVista('bienvenida');
      const { data, error } = await sb.from('familias').select('id').limit(1);
      if (error) throw error;
      if (session.user.is_anonymous) setVista(data.length ? 'nino' : 'entrarNino'); else setVista(data.length ? 'tutor' : 'crearFamilia');
    } catch (e) { setFallo(mensaje(e)); }
  }, []);
  useEffect(() => {
    ubicar();
    const { data } = sb.auth.onAuthStateChange((evento, sesion) => { // sin llamadas a Supabase aquí adentro: se bloquea
      if (evento === 'SIGNED_IN' && sesion && !sesion.user.is_anonymous) setTimeout(ubicar, 0);
      if (evento === 'SIGNED_OUT') setVista('bienvenida');
    });
    return () => data.subscription.unsubscribe();
  }, [ubicar]);

  const enPanel = vista === 'tutor' || vista === 'nino';
  const activar = useCallback(() => activarPush().then(setPush), []);
  useEffect(() => setAviso(null), [vista]);
  useEffect(() => { if (enPanel) activar(); }, [enPanel, activar]);

  const salirTutor = async () => { await desactivarPush().catch(() => {}); await sb.auth.signOut({ scope: 'local' }); };
  // El teléfono puede ser compartido: se cambia de niño con PIN, sin perder los avisos de cada uno.
  const cambiarNino = async () => { try { await rpc('salir_dispositivo', { p_token: null }); setVista('entrarNino'); } catch (e) { avisar(mensaje(e), true); } };

  const cargando = (error: string | null, reintentar: () => void) => error
    ? <View style={{ flex: 1, justifyContent: 'center', padding: 28, gap: 16, backgroundColor: c.fondo }}><Text style={{ fontSize: 60, textAlign: 'center' }}>📡</Text><T style={{ textAlign: 'center', fontFamily: f.fuerte }}>{error}</T><Boton texto="Intentar otra vez" onPress={reintentar} /></View>
    : <Espera />;

  const mensajeFlotante = aviso ? <Mensaje key={aviso.texto} {...aviso} onFin={finAviso} /> : null;
  return (
    <MensajeCtx.Provider value={mensajeFlotante}><View style={{ flex: 1 }}>
      <StatusBar style={vista === 'nino' || vista === 'bienvenida' || vista === 'cargando' ? 'light' : 'dark'} />
      {vista === 'cargando' ? cargando(fallo, ubicar)
        : vista === 'bienvenida' ? <Bienvenida elegir={(r) => setVista(r === 'tutor' ? 'entrarTutor' : 'entrarNino')} />
          : vista === 'entrarTutor' ? <EntrarTutor volver={() => setVista('bienvenida')} avisar={avisar} />
            : vista === 'crearFamilia' ? <CrearFamilia listo={ubicar} salir={() => sb.auth.signOut({ scope: 'local' })} avisar={avisar} />
              : vista === 'entrarNino' ? <EntrarNino volver={() => { sb.auth.signOut({ scope: 'local' }); setVista('bienvenida'); }} listo={ubicar} avisar={avisar} />
                : <ProveedorDatos key={vista} cargando={cargando} avisar={avisar} sinFamilia={ubicar}>
                  {vista === 'tutor' ? <PanelTutor salir={salirTutor} avisosActivos={push} activarAvisos={activar} /> : <PanelNino salir={cambiarNino} push={push} />}
                </ProveedorDatos>}
      {mensajeFlotante}
    </View></MensajeCtx.Provider>
  );
}
