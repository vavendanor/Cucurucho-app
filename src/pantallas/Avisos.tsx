import { useEffect } from 'react';
import { Pressable, Text, View } from 'react-native';
import { useDatos } from '../datos';
import { haceCuanto } from '../fechas';
import { sb } from '../supabase';
import { c, f } from '../tema';
import { Hoja, T, Tarjeta, Vacio } from '../ui';

export function Campana({ abrir, color = c.tinta, fondo = c.blanco }: { abrir: () => void; color?: string; fondo?: string }) {
  const n = useDatos().avisos.filter((a) => !a.leido).length;
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={n ? `Avisos, ${n} sin leer` : 'Avisos'} onPress={abrir} style={{ minWidth: 48, height: 48, paddingHorizontal: 10, borderRadius: 24, backgroundColor: fondo, alignItems: 'center', justifyContent: 'center', flexDirection: 'row', gap: 4 }}>
      <Text style={{ fontSize: 20 }}>🔔</Text>{n ? <Text style={{ fontFamily: f.fuerte, color, fontSize: 16 }}>{n}</Text> : null}
    </Pressable>
  );
}
export function Avisos({ abierta, cerrar }: { abierta: boolean; cerrar: () => void }) {
  const { avisos, recargar } = useDatos();
  useEffect(() => {
    if (!abierta) return;
    return () => { const ids = avisos.filter((a) => !a.leido).map((a) => a.id); if (ids.length) sb.from('avisos').update({ leido: true }).in('id', ids).then(recargar); };
  }, [abierta]); // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <Hoja abierta={abierta} cerrar={cerrar} titulo="Avisos">
      {avisos.length ? <View style={{ gap: 10 }}>{avisos.map((a) => (
        <Tarjeta key={a.id} style={{ gap: 2, backgroundColor: a.leido ? c.blanco : c.solFondo }}>
          <T style={{ fontFamily: f.fuerte }}>{a.titulo}</T><T>{a.cuerpo}</T><T style={{ fontSize: 14, color: c.suave }}>{haceCuanto(a.creado_at)}</T>
        </Tarjeta>))}</View> : <Vacio emoji="🔔" titulo="Nada por ahora" texto="Aquí quedan guardadas todas las notificaciones." />}
    </Hoja>
  );
}
