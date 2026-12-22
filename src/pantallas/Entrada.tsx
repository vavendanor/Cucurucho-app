import AsyncStorage from '@react-native-async-storage/async-storage';
import { ReactNode, useEffect, useState } from 'react';
import { Image, KeyboardAvoidingView, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { rpc, sb, mensaje } from '../supabase';
import { c, colorDe, f } from '../tema';
import { Boton, Campo, Segmento, Sub, T, Titulo, vibrar } from '../ui';

type Avisar = (t: string, malo?: boolean) => void;

function Marco({ children, volver }: { children: ReactNode; volver?: () => void }) {
  const m = useSafeAreaInsets();
  return (
    <KeyboardAvoidingView behavior="padding" style={{ flex: 1, backgroundColor: c.fondo }}>
      <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ flexGrow: 1, padding: 24, paddingTop: m.top + 20, paddingBottom: m.bottom + 24, gap: 18 }}>
        {volver ? <Pressable accessibilityRole="button" onPress={volver} hitSlop={8} style={{ minHeight: 44, justifyContent: 'center', alignSelf: 'flex-start' }}><T style={{ fontFamily: f.fuerte, color: c.marca }}>← Volver</T></Pressable> : null}
        {children}
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

export function Bienvenida({ elegir }: { elegir: (r: 'tutor' | 'nino') => void }) {
  const m = useSafeAreaInsets();
  return (
    <View style={{ flex: 1, backgroundColor: c.marca, padding: 24, paddingTop: m.top + 40, paddingBottom: m.bottom + 24 }}>
      <Text style={{ fontFamily: f.titulo, fontSize: 60, lineHeight: 74, color: c.sol }} maxFontSizeMultiplier={1} numberOfLines={1} adjustsFontSizeToFit>Cucurucho</Text>
      <T style={{ color: c.blanco, fontSize: 20, lineHeight: 28 }}>Haz tus tareas y gana tu recompensa.</T>
      <View style={{ flex: 1, minHeight: 90, alignItems: 'center', justifyContent: 'center' }}><Image source={require('../../assets/splash-icon.png')} accessibilityIgnoresInvertColors style={{ height: '88%', maxHeight: 300, aspectRatio: 1 }} resizeMode="contain" /></View>
      <T style={{ color: c.blanco, fontFamily: f.fuerte, marginBottom: 12 }}>¿Quién va a usar este teléfono?</T>
      <View style={{ gap: 12 }}>
        <Opcion emoji="🦊" titulo="Soy niño o niña" texto="Entro con el código y mi PIN" fondo={c.sol} onPress={() => elegir('nino')} />
        <Opcion emoji="🏡" titulo="Soy tutor" texto="Mamá, papá o quien está a cargo" fondo={c.blanco} onPress={() => elegir('tutor')} />
      </View>
    </View>
  );
}
const Opcion = ({ emoji, titulo, texto, fondo, onPress }: { emoji: string; titulo: string; texto: string; fondo: string; onPress: () => void }) => (
  <Pressable accessibilityRole="button" accessibilityLabel={titulo} onPress={onPress} style={({ pressed }) => [s.opcion, { backgroundColor: fondo }, pressed && { transform: [{ scale: 0.98 }] }]}>
    <Text style={{ fontSize: 40 }}>{emoji}</Text>
    <View style={{ flex: 1 }}><Sub>{titulo}</Sub><T>{texto}</T></View>
  </Pressable>
);

export function EntrarTutor({ volver, avisar }: { volver: () => void; avisar: Avisar }) {
  const [modo, setModo] = useState<'nueva' | 'tengo'>('nueva');
  const [correo, setCorreo] = useState(''); const [clave, setClave] = useState('');
  const [confirmar, setConfirmar] = useState(false);
  const seguir = async () => {
    const d = { email: correo.trim().toLowerCase(), password: clave };
    if (!d.email || !d.password) return avisar('Escribe tu correo y una contraseña.', true);
    const { data, error } = modo === 'nueva' ? await sb.auth.signUp(d) : await sb.auth.signInWithPassword(d);
    if (error) return avisar(mensaje(error), true);
    if (!data.session) { setConfirmar(true); setModo('tengo'); }
  };
  return (
    <Marco volver={volver}>
      <Titulo>{modo === 'nueva' ? 'Crea tu cuenta de tutor' : 'Hola de nuevo'}</Titulo>
      {confirmar ? <View style={s.nota}><T>Te mandamos un correo a {correo.trim()}. Ábrelo, confirma y vuelve aquí para entrar.</T></View> : null}
      <Segmento opciones={[['nueva', 'Cuenta nueva'], ['tengo', 'Ya tengo cuenta']]} valor={modo} onChange={setModo} />
      <Campo etiqueta="Correo" value={correo} onChangeText={setCorreo} keyboardType="email-address" autoCapitalize="none" autoComplete="email" placeholder="nombre@correo.com" />
      <Campo etiqueta="Contraseña" value={clave} onChangeText={setClave} secureTextEntry autoCapitalize="none" autoComplete={modo === 'nueva' ? 'new-password' : 'current-password'} ayuda={modo === 'nueva' ? 'Mínimo 6 caracteres.' : undefined} />
      <Boton texto={modo === 'nueva' ? 'Crear cuenta' : 'Entrar'} onPress={seguir} />
    </Marco>
  );
}

export function CrearFamilia({ listo, salir, avisar }: { listo: () => void; salir: () => void; avisar: Avisar }) {
  const [tutor, setTutor] = useState(''); const [familia, setFamilia] = useState('');
  const crear = async () => {
    if (!tutor.trim() || !familia.trim()) return avisar('Completa los dos nombres.', true);
    try { await rpc('crear_familia', { p_tutor: tutor, p_familia: familia, p_zona: Intl.DateTimeFormat().resolvedOptions().timeZone || 'America/Santiago' }); listo(); }
    catch (e) { avisar(mensaje(e), true); }
  };
  return (
    <Marco volver={salir}>
      <Titulo>Arma tu familia</Titulo>
      <Campo etiqueta="¿Cómo te llamas?" value={tutor} onChangeText={setTutor} placeholder="Tu nombre" maxLength={40} />
      <Campo etiqueta="Nombre de la familia" value={familia} onChangeText={setFamilia} placeholder="Los primos, Casa Rojas..." maxLength={60} />
      <Boton texto="Continuar" onPress={crear} />
    </Marco>
  );
}

type FamiliaVista = { nombre: string; ninos: { id: string; nombre: string; emoji: string; color: string }[] };
export function EntrarNino({ volver, listo, avisar }: { volver: () => void; listo: () => void; avisar: Avisar }) {
  const [codigo, setCodigo] = useState(''); const [fam, setFam] = useState<FamiliaVista | null>(null);
  const [nino, setNino] = useState<FamiliaVista['ninos'][0] | null>(null); const [pin, setPin] = useState(''); const [probando, setProbando] = useState(false);
  const buscar = async (cod: string) => {
    try {
      const { data } = await sb.auth.getSession();
      if (!data.session) { const { error } = await sb.auth.signInAnonymously(); if (error) throw error; }
      const r = await rpc<FamiliaVista | null>('ver_familia', { p_codigo: cod });
      if (!r) return avisar('No encontré ese código. Revísalo con tu tutor.', true);
      if (!r.ninos.length) return avisar('Tu tutor todavía no te agrega a la familia.', true);
      AsyncStorage.setItem('codigo', cod.trim().toUpperCase()); setFam(r);
    } catch (e) { avisar(mensaje(e), true); }
  };
  useEffect(() => { AsyncStorage.getItem('codigo').then((x) => { if (x) { setCodigo(x); buscar(x); } }); }, []); // eslint-disable-line react-hooks/exhaustive-deps
  const tecla = async (n: string) => {
    if (probando || !nino) return;
    vibrar(false);
    const p = n === '⌫' ? pin.slice(0, -1) : (pin + n).slice(0, 4);
    setPin(p);
    if (p.length < 4 || n === '⌫') return;
    setProbando(true);
    try {
      const r = await rpc<{ ok: boolean; error?: string }>('entrar_nino', { p_codigo: codigo, p_nino: nino.id, p_pin: p });
      if (r.ok) listo(); else { avisar(r.error ?? 'Prueba otra vez', true); setPin(''); }
    } catch (e) { avisar(mensaje(e), true); setPin(''); }
    setProbando(false);
  };

  if (fam && nino) {
    const col = colorDe(nino.color);
    return (
      <Marco volver={() => { setNino(null); setPin(''); }}>
        <View style={{ alignItems: 'center', gap: 8 }}>
          <View style={[s.cara, { backgroundColor: col.claro, width: 110, height: 110, borderRadius: 55 }]}><Text style={{ fontSize: 60 }}>{nino.emoji}</Text></View>
          <Titulo>Hola, {nino.nombre}</Titulo><T>Escribe tu PIN</T>
          <View style={{ flexDirection: 'row', gap: 14, marginVertical: 8 }} accessibilityLabel={`${pin.length} de 4 números`}>
            {[0, 1, 2, 3].map((i) => <View key={i} style={{ width: 22, height: 22, borderRadius: 11, borderWidth: 3, borderColor: col.fuerte, backgroundColor: i < pin.length ? col.fuerte : c.blanco }} />)}
          </View>
        </View>
        <View style={s.teclado}>
          {['1', '2', '3', '4', '5', '6', '7', '8', '9', '', '0', '⌫'].map((n, i) => n ? (
            <Pressable key={i} accessibilityRole="button" accessibilityLabel={n === '⌫' ? 'Borrar' : n} onPress={() => tecla(n)} style={({ pressed }) => [s.tecla, pressed && { backgroundColor: col.claro }]}>
              <Text style={{ fontFamily: f.sub, fontSize: 28, color: c.tinta }}>{n}</Text></Pressable>
          ) : <View key={i} style={[s.tecla, { backgroundColor: 'transparent' }]} />)}
        </View>
      </Marco>
    );
  }
  if (fam) return (
    <Marco volver={() => setFam(null)}>
      <Titulo>¿Quién eres?</Titulo>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 14 }}>
        {fam.ninos.map((n) => (
          <Pressable key={n.id} accessibilityRole="button" accessibilityLabel={n.nombre} onPress={() => setNino(n)} style={[s.quien, { backgroundColor: colorDe(n.color).fuerte }]}>
            <View style={[s.cara, { backgroundColor: colorDe(n.color).claro }]}><Text style={{ fontSize: 46 }}>{n.emoji}</Text></View>
            <Sub style={{ color: c.blanco }}>{n.nombre}</Sub>
          </Pressable>
        ))}
      </View>
    </Marco>
  );
  return (
    <Marco volver={volver}>
      <Titulo>Código de tu familia</Titulo>
      <T>Pídeselo a tu tutor. Está en su app, en la pestaña Familia.</T>
      <Campo etiqueta="Código" value={codigo} onChangeText={(x) => setCodigo(x.toUpperCase().replace(/[^A-Z0-9]/g, ''))} maxLength={6} autoCapitalize="characters" autoCorrect={false} placeholder="ABC234"
        style={{ fontFamily: f.titulo, fontSize: 32, letterSpacing: 8, textAlign: 'center' }} />
      <Boton texto="Buscar mi familia" onPress={() => (codigo.length === 6 ? buscar(codigo) : avisar('El código tiene 6 letras y números.', true))} />
    </Marco>
  );
}

const s = StyleSheet.create({
  opcion: { flexDirection: 'row', alignItems: 'center', gap: 16, borderRadius: 24, padding: 18, minHeight: 96 },
  nota: { backgroundColor: c.solFondo, borderRadius: 16, padding: 14 },
  cara: { width: 84, height: 84, borderRadius: 42, alignItems: 'center', justifyContent: 'center' },
  quien: { flexGrow: 1, flexBasis: '45%', alignItems: 'center', gap: 10, padding: 20, borderRadius: 26 },
  teclado: { flexDirection: 'row', flexWrap: 'wrap', gap: 10, justifyContent: 'center', maxWidth: 330, alignSelf: 'center' },
  tecla: { width: 96, height: 66, borderRadius: 20, backgroundColor: c.blanco, alignItems: 'center', justifyContent: 'center' },
});
