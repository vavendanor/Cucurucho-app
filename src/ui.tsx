import * as Haptics from 'expo-haptics';
import { createContext, ReactNode, useContext, useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator, Animated, Easing, KeyboardAvoidingView, Modal, Platform, Pressable, ScrollView, StyleProp, StyleSheet, Text, TextInput, TextInputProps, TextStyle, useWindowDimensions, View, ViewStyle,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { c, f } from './tema';

type Hijos = { children?: ReactNode };
export const T = ({ children, style, lineas }: Hijos & { style?: StyleProp<TextStyle>; lineas?: number }) =>
  <Text style={[s.texto, style]} numberOfLines={lineas} maxFontSizeMultiplier={1.3}>{children}</Text>;
export const Titulo = ({ children, style }: Hijos & { style?: StyleProp<TextStyle> }) =>
  <Text accessibilityRole="header" style={[s.titulo, style]} maxFontSizeMultiplier={1.2}>{children}</Text>;
export const Sub = ({ children, style }: Hijos & { style?: StyleProp<TextStyle> }) =>
  <Text accessibilityRole="header" style={[s.sub, style]} maxFontSizeMultiplier={1.2}>{children}</Text>;

export const vibrar = (bien = true) => { if (Platform.OS !== 'web') (bien ? Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success) : Haptics.selectionAsync()).catch(() => {}); };

export function Boton({ texto, onPress, color = c.marca, suave, chico, ocupado, style }: {
  texto: string; onPress: () => unknown; color?: string; suave?: boolean; chico?: boolean; ocupado?: boolean; style?: StyleProp<ViewStyle>;
}) {
  const [corriendo, setCorriendo] = useState(false);
  const espera = corriendo || ocupado;
  const tocar = async () => { if (espera) return; setCorriendo(true); try { await onPress(); } finally { setCorriendo(false); } };
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={texto} accessibilityState={{ busy: !!espera }} onPress={tocar}
      style={({ pressed }) => [s.boton, chico && s.botonChico, { backgroundColor: suave ? c.blanco : color, borderColor: suave ? c.linea : color }, pressed && { transform: [{ scale: 0.97 }] }, style]}>
      {espera ? <ActivityIndicator color={suave ? color : c.blanco} /> :
        <Text style={[s.botonTexto, chico && { fontSize: 15 }, { color: suave ? color : c.blanco }]} maxFontSizeMultiplier={1.2}>{texto}</Text>}
    </Pressable>
  );
}

export const Campo = ({ etiqueta, ayuda, ...p }: TextInputProps & { etiqueta: string; ayuda?: string }) => (
  <View style={{ gap: 6 }}>
    <T style={s.etiqueta}>{etiqueta}</T>
    <TextInput accessibilityLabel={etiqueta} placeholderTextColor="#75729A" {...p} style={[s.campo, p.multiline && { minHeight: 76, textAlignVertical: 'top' }, p.style]} />
    {ayuda ? <T style={s.ayuda}>{ayuda}</T> : null}
  </View>
);

export const Grupo = ({ etiqueta, ayuda, children }: Hijos & { etiqueta: string; ayuda?: string }) => (
  <View style={{ gap: 8 }}><T style={s.etiqueta}>{etiqueta}</T>{children}{ayuda ? <T style={s.ayuda}>{ayuda}</T> : null}</View>
);

export const Ficha = ({ texto, activa, onPress, color = c.marca }: { texto: string; activa?: boolean; onPress: () => void; color?: string }) => (
  <Pressable accessibilityRole="button" accessibilityLabel={texto} accessibilityState={{ selected: !!activa }} onPress={() => { vibrar(false); onPress(); }}
    style={[s.ficha, activa && { backgroundColor: color, borderColor: color }]}>
    <Text style={[s.fichaTexto, activa && { color: c.blanco }]} maxFontSizeMultiplier={1.2}>{texto}</Text>
  </Pressable>
);
export const Fila = ({ children, style }: Hijos & { style?: StyleProp<ViewStyle> }) => <View style={[{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }, style]}>{children}</View>;

export function Segmento<K extends string>({ opciones, valor, onChange, color = c.marca }: { opciones: [K, string][]; valor: K; onChange: (k: K) => void; color?: string }) {
  return (
    <View style={s.segmento} accessibilityRole="tablist">
      {opciones.map(([k, t]) => (
        <Pressable key={k} accessibilityRole="tab" accessibilityLabel={t} accessibilityState={{ selected: k === valor }} onPress={() => { vibrar(false); onChange(k); }}
          style={[s.segmentoOpcion, k === valor && { backgroundColor: color }]}>
          <Text style={[s.fichaTexto, k === valor && { color: c.blanco }]} maxFontSizeMultiplier={1.1}>{t}</Text>
        </Pressable>
      ))}
    </View>
  );
}

export const Tarjeta = ({ children, style }: Hijos & { style?: StyleProp<ViewStyle> }) => <View style={[s.tarjeta, style]}>{children}</View>;
export const Vacio = ({ emoji, titulo, texto, children }: Hijos & { emoji: string; titulo: string; texto: string }) => (
  <View style={{ alignItems: 'center', gap: 6, paddingVertical: 28, paddingHorizontal: 20 }}>
    <Text style={{ fontSize: 44 }}>{emoji}</Text><Sub style={{ textAlign: 'center' }}>{titulo}</Sub>
    <T style={{ textAlign: 'center', color: c.suave }}>{texto}</T>{children}
  </View>
);

/** Barra de avance cortada en un trozo por tarea, para que se pueda contar. */
export function Trozos({ total, listas, color, fondo = c.linea }: { total: number; listas: number; color: string; fondo?: string }) {
  if (total > 14) return <View style={[s.barra, { backgroundColor: fondo }]}><View style={{ width: `${(listas / total) * 100}%`, backgroundColor: color, borderRadius: 7 }} /></View>;
  return <View style={{ flexDirection: 'row', gap: 4 }}>{Array.from({ length: Math.max(total, 1) }, (_, i) =>
    <View key={i} style={{ flex: 1, height: 14, borderRadius: 7, backgroundColor: i < listas ? color : fondo }} />)}</View>;
}

// Las hojas tapan la pantalla completa, así que repiten el mensaje flotante encima.
export const MensajeCtx = createContext<ReactNode>(null);

export function Hoja({ abierta, cerrar, titulo, children, pie }: Hijos & { abierta: boolean; cerrar: () => void; titulo: string; pie?: ReactNode }) {
  const m = useSafeAreaInsets();
  const mensaje = useContext(MensajeCtx);
  return (
    <Modal visible={abierta} animationType="slide" onRequestClose={cerrar}>
      <KeyboardAvoidingView behavior="padding" style={{ flex: 1, backgroundColor: c.fondo }}>
        <View style={[s.hojaCabeza, { paddingTop: m.top + 10 }]}>
          <Titulo style={{ flex: 1, fontSize: 24 }}>{titulo}</Titulo>
          <Pressable accessibilityRole="button" accessibilityLabel="Cerrar" hitSlop={8} onPress={cerrar} style={s.cerrar}><Text style={{ fontFamily: f.fuerte, fontSize: 18, color: c.tinta }}>✕</Text></Pressable>
        </View>
        <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ padding: 18, gap: 20, paddingBottom: 32 }}>{children}</ScrollView>
        {pie ? <View style={[s.hojaPie, { paddingBottom: m.bottom + 14 }]}>{pie}</View> : null}
      </KeyboardAvoidingView>
      {mensaje}
    </Modal>
  );
}

/** Pregunta antes de borrar algo. */
export function Confirmar({ texto, detalle, accion, si, no }: { texto: string; detalle: string; accion: string; si: () => unknown; no: () => void }) {
  return (
    <Modal visible transparent animationType="fade" onRequestClose={no}>
      <View style={s.velo}><Tarjeta style={{ gap: 14, padding: 22 }}>
        <Sub>{texto}</Sub><T style={{ color: c.suave }}>{detalle}</T>
        <Boton texto={accion} color={c.alerta} onPress={si} /><Boton suave texto="Mejor no" onPress={no} />
      </Tarjeta></View>
    </Modal>
  );
}

export function Mensaje({ texto, malo, onFin }: { texto: string; malo?: boolean; onFin: () => void }) {
  const m = useSafeAreaInsets();
  useEffect(() => { const t = setTimeout(onFin, malo ? 4500 : 2600); return () => clearTimeout(t); }, [texto, malo, onFin]);
  return <View pointerEvents="none" accessibilityLiveRegion="polite" style={[s.mensaje, { bottom: m.bottom + 92, backgroundColor: malo ? c.alerta : c.tinta }]}><Text style={{ color: c.blanco, fontFamily: f.fuerte, fontSize: 16, textAlign: 'center' }}>{texto}</Text></View>;
}

const PAPELES = ['#FFC933', '#FF6B5E', '#22C498', '#4AA8FF', '#A98BFF', '#FF77B0'];
/** Papel picado al completar una tarea. */
export function Fiesta({ onFin }: { onFin: () => void }) {
  const { width, height } = useWindowDimensions();
  const t = useRef(new Animated.Value(0)).current;
  const papeles = useRef(Array.from({ length: 36 }, (_, i) => ({ x: Math.random(), giro: Math.random() * 900 - 450, d: Math.random() * 120 - 60, largo: 0.6 + Math.random() * 0.5, color: PAPELES[i % PAPELES.length], ancho: 8 + Math.random() * 8 }))).current;
  useEffect(() => { Animated.timing(t, { toValue: 1, duration: 1700, easing: Easing.out(Easing.quad), useNativeDriver: Platform.OS !== 'web' }).start(({ finished }) => finished && onFin()); }, []); // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <View pointerEvents="none" style={StyleSheet.absoluteFill}>
      {papeles.map((p, i) => <Animated.View key={i} style={{
        position: 'absolute', left: p.x * width, top: -20, width: p.ancho, height: 14, borderRadius: 3, backgroundColor: p.color,
        opacity: t.interpolate({ inputRange: [0, 0.75, 1], outputRange: [1, 1, 0] }),
        transform: [{ translateY: t.interpolate({ inputRange: [0, 1], outputRange: [0, height * p.largo] }) }, { translateX: t.interpolate({ inputRange: [0, 1], outputRange: [0, p.d] }) },
          { rotate: t.interpolate({ inputRange: [0, 1], outputRange: ['0deg', `${p.giro}deg`] }) }],
      }} />)}
    </View>
  );
}

export function Pestanas<K extends string>({ opciones, valor, onChange, color = c.marca }: { opciones: { k: K; emoji: string; texto: string; punto?: number }[]; valor: K; onChange: (k: K) => void; color?: string }) {
  const m = useSafeAreaInsets();
  return (
    <View style={[s.pestanas, { paddingBottom: m.bottom + 6 }]} accessibilityRole="tablist">
      {opciones.map((o) => {
        const si = o.k === valor;
        return (
          <Pressable key={o.k} accessibilityRole="tab" accessibilityLabel={o.texto + (o.punto ? `, ${o.punto} por revisar` : '')} accessibilityState={{ selected: si }} style={s.pestana} onPress={() => { vibrar(false); onChange(o.k); }}>
            <View style={[s.pestanaIcono, si && { backgroundColor: color + '22' }]}><Text style={{ fontSize: 21, opacity: si ? 1 : 0.65 }}>{o.emoji}</Text>
              {o.punto ? <View style={s.punto}><Text style={{ color: c.blanco, fontFamily: f.fuerte, fontSize: 11 }}>{o.punto}</Text></View> : null}</View>
            <Text numberOfLines={1} style={{ fontFamily: si ? f.fuerte : f.texto, fontSize: 12.5, color: si ? color : c.suave }} maxFontSizeMultiplier={1.1}>{o.texto}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}

const s = StyleSheet.create({
  texto: { fontFamily: f.texto, fontSize: 16, lineHeight: 22, color: c.tinta },
  titulo: { fontFamily: f.titulo, fontSize: 30, lineHeight: 36, color: c.tinta },
  sub: { fontFamily: f.sub, fontSize: 20, lineHeight: 26, color: c.tinta },
  boton: { minHeight: 54, borderRadius: 18, borderWidth: 2, paddingHorizontal: 20, alignItems: 'center', justifyContent: 'center' },
  botonChico: { minHeight: 44, borderRadius: 14, paddingHorizontal: 14 },
  botonTexto: { fontFamily: f.fuerte, fontSize: 18, textAlign: 'center' },
  etiqueta: { fontFamily: f.fuerte, fontSize: 15 },
  ayuda: { fontSize: 14, lineHeight: 19, color: c.suave },
  campo: { fontFamily: f.texto, fontSize: 17, color: c.tinta, backgroundColor: c.blanco, borderWidth: 2, borderColor: c.linea, borderRadius: 16, paddingHorizontal: 16, paddingVertical: 13 },
  ficha: { minHeight: 44, justifyContent: 'center', paddingHorizontal: 14, borderRadius: 14, borderWidth: 2, borderColor: c.linea, backgroundColor: c.blanco },
  fichaTexto: { fontFamily: f.fuerte, fontSize: 15, color: c.tinta },
  segmento: { flexDirection: 'row', backgroundColor: c.blanco, borderRadius: 16, padding: 4, gap: 4 },
  segmentoOpcion: { flex: 1, minHeight: 44, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  tarjeta: { backgroundColor: c.blanco, borderRadius: 22, padding: 16, gap: 10 },
  barra: { height: 14, borderRadius: 7, overflow: 'hidden', flexDirection: 'row' },
  hojaCabeza: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 18, paddingBottom: 10, backgroundColor: c.blanco },
  hojaPie: { backgroundColor: c.blanco, paddingHorizontal: 18, paddingTop: 14, gap: 8 },
  cerrar: { width: 44, height: 44, borderRadius: 22, backgroundColor: c.fondo, alignItems: 'center', justifyContent: 'center' },
  velo: { flex: 1, backgroundColor: 'rgba(29,26,57,0.55)', justifyContent: 'center', padding: 24 },
  mensaje: { position: 'absolute', left: 20, right: 20, padding: 14, borderRadius: 16 },
  pestanas: { flexDirection: 'row', backgroundColor: c.blanco, paddingTop: 8, borderTopWidth: 1, borderTopColor: c.linea },
  pestana: { flex: 1, alignItems: 'center', gap: 2, minHeight: 52 },
  pestanaIcono: { paddingHorizontal: 18, paddingVertical: 2, borderRadius: 14 },
  punto: { position: 'absolute', top: -4, right: 4, minWidth: 19, height: 19, borderRadius: 10, backgroundColor: c.alerta, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 5 },
});
