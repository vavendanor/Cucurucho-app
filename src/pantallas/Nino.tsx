import * as ImagePicker from 'expo-image-picker';
import { useEffect, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useDatos } from '../datos';
import { fechaLarga, hora, nombreRango, Periodo, rango, sumar } from '../fechas';
import { avance, cerrada, comoLeDicen, Item, itemsDe, necesarias, racha, vencida } from '../logica';
import { programarMananas } from '../push';
import { rpc, sb } from '../supabase';
import { c, caras, colorDe, colores, f } from '../tema';
import { Boton, Campo, Ficha, Fiesta, Fila as Linea, Grupo, Hoja, Pestanas, Segmento, Sub, T, Tarjeta, Titulo, Trozos, Vacio, vibrar } from '../ui';
import { Avisos, Campana } from './Avisos';
import { Emojis } from './Formularios';

async function fotografiar(i: Item): Promise<string | null> {
  const { granted } = await ImagePicker.requestCameraPermissionsAsync();
  if (!granted) throw new Error('Para mandar la foto, permite el uso de la cámara.');
  const r = await ImagePicker.launchCameraAsync({ mediaTypes: ['images'], quality: 0.4 });
  if (r.canceled) return null;
  const ruta = `${i.familia_id}/${i.nino_id}/${i.id}-${Date.now()}.jpg`;
  const { error } = await sb.storage.from('fotos').upload(ruta, await (await fetch(r.assets[0].uri)).arrayBuffer(), { contentType: 'image/jpeg' });
  if (error) throw error;
  return ruta;
}

const cuando = (p: Periodo) => (p === 'dia' ? 'hoy' : p === 'semana' ? 'esta semana' : 'este mes');

export function PanelNino({ salir, push }: { salir: () => void; push: boolean | null }) {
  const d = useDatos();
  const m = useSafeAreaInsets();
  const yo = d.ninos[0];
  const [tab, setTab] = useState<'tareas' | 'premios'>('tareas');
  const [p, setP] = useState<Periodo>('dia');
  const [verAvisos, setVerAvisos] = useState(false); const [verPerfil, setVerPerfil] = useState(false); const [fiesta, setFiesta] = useState(0); const [detalle, setDetalle] = useState<Item | null>(null);
  const col = colorDe(yo.color);
  const puntos = d.saldos[yo.id] ?? 0, dias = racha(d.items, yo.id, d.hoy);

  useEffect(() => {
    if (push === null) return;
    const dias = push ? [] : Array.from({ length: 7 }, (_, k) => sumar(d.hoy, k));
    programarMananas(dias.flatMap((fecha) => {
      const l = d.items.filter((i) => i.estado === 'pendiente' && i.inicio <= fecha && i.fin >= fecha && d.tareas[i.tarea_id]);
      return l.length ? [{ fecha, titulo: `¡Buenos días, ${comoLeDicen(yo)}! ${yo.emoji}`, cuerpo: `Hoy tienes ${l.length === 1 ? '1 tarea' : `${l.length} tareas`}: ${l.map((i) => `${d.tareas[i.tarea_id].emoji} ${d.tareas[i.tarea_id].titulo}`).join(', ')}` }] : [];
    }), hora(d.familia.hora_manana));
  }, [push, d.items, d.tareas, d.hoy, d.familia.hora_manana, yo]);

  const [a, b] = rango(p, d.hoy);
  // En semana y mes mostramos lo propio de ese período; lo de cada día vive en "Hoy".
  const lista = d.items.filter((i) => i.periodo === p && i.fin >= a && i.fin <= b);
  const pendientes = lista.filter((i) => i.estado === 'pendiente' && !cerrada(i)), hechas = lista.filter((i) => i.estado !== 'pendiente');
  const metas = d.recompensas.filter((r) => r.tipo === 'meta' && r.periodo === p);
  const deMeta = avance(itemsDe(d.items, yo.id, p, d.hoy));

  const completar = (i: Item) => d.hacer(async () => {
    let foto: string | null = null;
    if (d.tareas[i.tarea_id]?.pide_foto) { foto = await fotografiar(i); if (!foto) return; }
    await rpc('completar_item', { p_id: i.id, p_foto: foto });
    vibrar(); setFiesta((n) => n + 1); setDetalle(null);
  });

  return (
    <View style={{ flex: 1, backgroundColor: c.fondo }}>
      <ScrollView contentContainerStyle={{ paddingBottom: 28 }}>
        <View style={[s.cabeza, { backgroundColor: col.fuerte, paddingTop: m.top + 16 }]}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
            <Pressable accessibilityRole="button" accessibilityLabel="Mi perfil" onPress={() => setVerPerfil(true)} style={[s.cara, { backgroundColor: col.claro }]}><Text style={{ fontSize: 34 }}>{yo.emoji}</Text></Pressable>
            <View style={{ flex: 1 }}><Titulo style={{ color: c.blanco, fontSize: 28, lineHeight: 34 }}>{comoLeDicen(yo)}</Titulo><T style={{ color: c.blanco }}>{fechaLarga(d.hoy)}</T></View>
            <Campana abrir={() => setVerAvisos(true)} />
          </View>
          <View style={{ flexDirection: 'row', gap: 10 }}>
            <Dato emoji="⭐" valor={puntos} texto={puntos === 1 ? 'punto' : 'puntos'} />
            <Dato emoji="🔥" valor={dias} texto={dias === 1 ? 'día seguido' : 'días seguidos'} />
          </View>
        </View>

        {tab === 'tareas' ? (
          <View style={{ padding: 16, gap: 16 }}>
            <Segmento color={col.fuerte} opciones={[['dia', 'Hoy'], ['semana', 'Semana'], ['mes', 'Mes']]} valor={p} onChange={setP} />
            {metas.map((r) => {
              const meta = necesarias(deMeta.total, r.porcentaje);
              const [ini] = rango(p, d.hoy);
              const ganada = d.canjes.some((x) => x.recompensa_id === r.id && x.inicio === ini && x.estado !== 'cancelada');
              const faltan = meta - deMeta.listas;
              return (
                <View key={r.id} style={[s.meta, { backgroundColor: ganada ? c.okFondo : c.solFondo }]}>
                  <Text style={{ fontSize: 46 }}>{r.emoji}</Text>
                  <View style={{ flex: 1, gap: 6 }}>
                    <Sub>{r.titulo}</Sub>
                    <Trozos total={meta} listas={ganada ? meta : Math.min(deMeta.listas, meta)} color={ganada ? c.ok : col.fuerte} fondo="#FFFFFF" />
                    <T>{!deMeta.total ? 'Aún no hay tareas para ganarla.' : ganada ? '¡La ganaste!' : faltan <= 0 ? 'Todo hecho. Falta que lo revisen.' : faltan === 1 ? `Te falta 1 tarea ${cuando(p)}` : `Te faltan ${faltan} tareas ${cuando(p)}`}</T>
                  </View>
                </View>
              );
            })}
            {pendientes.length ? <View style={{ gap: 10 }}>{pendientes.map((i) => <Fila key={i.id} i={i} color={col.fuerte} claro={col.claro} hacer={() => completar(i)} ver={() => setDetalle(i)} />)}</View>
              : hechas.length ? <Vacio emoji="🎉" titulo="¡Terminaste todo!" texto={p === 'dia' ? 'No te queda nada para hoy. A jugar.' : `No te queda nada para ${cuando(p)}.`} />
                : <Vacio emoji="😎" titulo="Sin tareas" texto={p === 'dia' ? 'Hoy no tienes tareas.' : `No tienes tareas para ${cuando(p)}.`} />}
            {hechas.length ? <View style={{ gap: 10 }}><Sub>Hechas</Sub>{hechas.map((i) => <Fila key={i.id} i={i} color={col.fuerte} claro={col.claro} hacer={() => {}} ver={() => setDetalle(i)} />)}</View> : null}
          </View>
        ) : <Premios puntos={puntos} color={col.fuerte} festejar={() => setFiesta((n) => n + 1)} />}
      </ScrollView>
      <Pestanas color={col.fuerte} valor={tab} onChange={setTab} opciones={[{ k: 'tareas', emoji: '✅', texto: 'Mis tareas' }, { k: 'premios', emoji: '🎁', texto: 'Recompensas' }]} />
      <Detalle i={detalle} cerrar={() => setDetalle(null)} completar={completar} color={col.fuerte} />
      {verPerfil ? <Perfil cerrar={() => setVerPerfil(false)} salir={salir} /> : null}
      <Avisos abierta={verAvisos} cerrar={() => setVerAvisos(false)} />
      {fiesta ? <Fiesta key={fiesta} onFin={() => setFiesta(0)} /> : null}
    </View>
  );
}

function Perfil({ cerrar, salir }: { cerrar: () => void; salir: () => void }) {
  const d = useDatos();
  const yo = d.ninos[0];
  const [x, setX] = useState({ apodo: yo.apodo ?? '', emoji: yo.emoji, color: yo.color });
  return (
    <Hoja abierta cerrar={cerrar} titulo="Mi perfil" pie={<Boton color={colorDe(x.color).fuerte} texto="Guardar" onPress={async () => { if (await d.hacer(() => rpc('editar_mi_perfil', { p_apodo: x.apodo, p_emoji: x.emoji, p_color: x.color }), '¡Quedó genial!')) cerrar(); }} />}>
      <Campo etiqueta="Mi apodo" value={x.apodo} onChangeText={(apodo) => setX({ ...x, apodo })} maxLength={20} placeholder={yo.nombre} />
      <Grupo etiqueta="Mi dibujo"><Emojis lista={caras} valor={x.emoji} onChange={(emoji) => setX({ ...x, emoji })} /></Grupo>
      <Grupo etiqueta="Mi color"><Linea>{Object.entries(colores).map(([k, v]) => <Ficha key={k} texto={v.nombre} color={v.fuerte} activa={x.color === k} onPress={() => setX({ ...x, color: k })} />)}</Linea></Grupo>
      <Boton suave texto="Cambiar de niño" onPress={() => { cerrar(); salir(); }} />
    </Hoja>
  );
}

const Dato = ({ emoji, valor, texto }: { emoji: string; valor: number; texto: string }) => (
  <View style={s.dato}><Text style={{ fontSize: 22 }}>{emoji}</Text>
    <Text style={{ flex: 1, fontFamily: f.texto, fontSize: 14, color: c.tinta }} maxFontSizeMultiplier={1.1}><Text style={{ fontFamily: f.titulo, fontSize: 22 }}>{valor}</Text> {texto}</Text></View>
);

function horario(i: Item, desde?: string | null, hasta?: string | null) {
  if (i.periodo !== 'dia') return `Hasta el ${fechaLarga(i.fin).toLowerCase()}`;
  if (desde && hasta) return `De ${hora(desde)} a ${hora(hasta)}`;
  if (hasta) return `Antes de las ${hora(hasta)}`;
  if (desde) return `Desde las ${hora(desde)}`;
  return 'Durante el día';
}

function Fila({ i, color, claro, hacer, ver }: { i: Item; color: string; claro: string; hacer: () => unknown; ver: () => void }) {
  const t = useDatos().tareas[i.tarea_id];
  const [ocupada, setOcupada] = useState(false);
  if (!t) return null;
  const lista = i.estado !== 'pendiente', tarde = vencida(i);
  return (
    <View style={[s.fila, lista && { backgroundColor: 'transparent', borderColor: c.linea }]}>
      <Pressable accessibilityRole="button" accessibilityLabel={`Ver ${t.titulo}`} onPress={ver} style={{ flex: 1, flexDirection: 'row', alignItems: 'center', gap: 12 }}>
        <View style={[s.icono, { backgroundColor: claro }]}><Text style={{ fontSize: 28 }}>{t.emoji}</Text></View>
        <View style={{ flex: 1 }}>
          <T style={[{ fontFamily: f.fuerte, fontSize: 18, lineHeight: 23 }]}>{t.titulo}</T>
          {i.nota && !lista ? <T style={{ color: c.alerta, fontSize: 15 }}>“{i.nota}”</T> : null}
          <T style={{ fontSize: 15, color: tarde ? c.alerta : lista && i.estado === 'aprobada' ? c.ok : c.suave }}>
            {i.estado === 'enviada' ? 'Esperando revisión' : i.estado === 'aprobada' ? (i.puntos ? `Lista, +${i.puntos} ⭐` : 'Lista') : tarde ? 'Se pasó la hora, ¡todavía puedes!' : horario(i, t.hora_desde, t.hora_hasta) + (i.puntos ? `  ·  ${i.puntos} ⭐` : '')}
          </T>
        </View>
      </Pressable>
      <Pressable accessibilityRole="checkbox" accessibilityLabel={lista ? `${t.titulo}, hecha` : `Marcar ${t.titulo} como hecha`} accessibilityState={{ checked: lista, busy: ocupada }} disabled={lista || ocupada} hitSlop={8}
        onPress={async () => { setOcupada(true); await hacer(); setOcupada(false); }}
        style={({ pressed }) => [s.check, { borderColor: color }, (lista || pressed || ocupada) && { backgroundColor: i.estado === 'enviada' ? c.sol : lista ? c.ok : claro, borderColor: i.estado === 'enviada' ? c.sol : lista ? c.ok : color }]}>
        <Text style={{ fontFamily: f.titulo, fontSize: 24, lineHeight: 30, color: i.estado === 'enviada' ? c.tinta : lista ? c.blanco : color }}>{i.estado === 'enviada' ? '…' : lista ? '✓' : t.pide_foto ? '📷' : ''}</Text>
      </Pressable>
    </View>
  );
}

function Detalle({ i, cerrar, completar, color }: { i: Item | null; cerrar: () => void; completar: (i: Item) => Promise<unknown>; color: string }) {
  const d = useDatos();
  if (!i) return null;
  const t = d.tareas[i.tarea_id];
  return (
    <Hoja abierta cerrar={cerrar} titulo={t.titulo} pie={
      i.estado === 'pendiente' ? <Boton color={color} texto={t.pide_foto ? 'Tomar foto y terminar' : '¡Listo, la hice!'} onPress={() => completar(i)} />
        : i.estado === 'enviada' ? <Boton suave color={color} texto="Me equivoqué, aún no la hago" onPress={async () => { if (await d.hacer(() => rpc('deshacer_item', { p_id: i.id }))) cerrar(); }} /> : undefined}>
      <Text style={{ fontSize: 90, textAlign: 'center' }}>{t.emoji}</Text>
      {t.detalle ? <T style={{ fontSize: 19, lineHeight: 27 }}>{t.detalle}</T> : null}
      <Tarjeta><T>🕒  {horario(i, t.hora_desde, t.hora_hasta)}</T>{i.puntos ? <T>⭐  {i.puntos} puntos</T> : null}{t.pide_foto ? <T>📷  Hay que mandar una foto</T> : null}</Tarjeta>
      {i.nota ? <Tarjeta style={{ backgroundColor: c.alertaFondo }}><T style={{ fontFamily: f.fuerte }}>Te dijeron</T><T>{i.nota}</T></Tarjeta> : null}
    </Hoja>
  );
}

function Premios({ puntos, color, festejar }: { puntos: number; color: string; festejar: () => void }) {
  const d = useDatos();
  const metas = d.recompensas.filter((r) => r.tipo === 'meta'), canjeables = d.recompensas.filter((r) => r.tipo === 'puntos');
  const mias = d.canjes.filter((x) => x.estado !== 'cancelada');
  return (
    <View style={{ padding: 16, gap: 22 }}>
      {mias.length ? <View style={{ gap: 10 }}><Sub>Ganadas</Sub>{mias.slice(0, 8).map((x) => (
        <View key={x.id} style={[s.meta, { backgroundColor: x.estado === 'pendiente' ? c.okFondo : c.blanco }]}><Text style={{ fontSize: 34 }}>{x.emoji}</Text>
          <View style={{ flex: 1 }}><T style={{ fontFamily: f.fuerte, fontSize: 18 }}>{x.titulo}</T><T style={{ color: c.suave }}>{x.estado === 'pendiente' ? 'Pídele a tu tutor que la cumpla' : 'Ya la disfrutaste'}</T></View></View>))}</View> : null}
      {canjeables.length ? <View style={{ gap: 10 }}><Sub>Cambia tus puntos</Sub>{canjeables.map((r) => {
        const falta = r.costo! - puntos;
        return (
          <Tarjeta key={r.id}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}><Text style={{ fontSize: 38 }}>{r.emoji}</Text>
              <View style={{ flex: 1 }}><T style={{ fontFamily: f.fuerte, fontSize: 18 }}>{r.titulo}</T><T style={{ color: c.suave }}>{r.costo} puntos</T></View>
              {falta <= 0 ? <Boton chico color={color} texto="Canjear" onPress={async () => { if (await d.hacer(() => rpc('canjear', { p_recompensa: r.id }), '¡Canjeada! Tu tutor ya lo sabe')) festejar(); }} /> : null}</View>
            {falta > 0 ? <><Trozos total={100} listas={(puntos / r.costo!) * 100} color={color} /><T style={{ fontSize: 15 }}>Te faltan {falta} puntos</T></> : null}
          </Tarjeta>
        );
      })}</View> : null}
      {metas.length ? <View style={{ gap: 10 }}><Sub>Por completar tareas</Sub>{metas.map((r) => {
        const v = avance(itemsDe(d.items, d.ninos[0].id, r.periodo!, d.hoy)); const meta = necesarias(v.total, r.porcentaje);
        return <Tarjeta key={r.id}><View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}><Text style={{ fontSize: 38 }}>{r.emoji}</Text>
          <View style={{ flex: 1 }}><T style={{ fontFamily: f.fuerte, fontSize: 18 }}>{r.titulo}</T><T style={{ color: c.suave }}>{nombreRango(r.periodo!, d.hoy, d.hoy)}: {Math.min(v.listas, meta)} de {meta} tareas</T></View></View>
          <Trozos total={meta} listas={Math.min(v.listas, meta)} color={color} /></Tarjeta>;
      })}</View> : null}
      {!mias.length && !d.recompensas.length ? <Vacio emoji="🎁" titulo="Pronto habrá recompensas" texto="Cuando tu tutor agregue una, la verás aquí." /> : null}
    </View>
  );
}

const s = StyleSheet.create({
  cabeza: { paddingHorizontal: 18, paddingBottom: 18, gap: 14, borderBottomLeftRadius: 30, borderBottomRightRadius: 30 },
  cara: { width: 60, height: 60, borderRadius: 30, alignItems: 'center', justifyContent: 'center' },
  dato: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 8, backgroundColor: c.blanco, borderRadius: 18, paddingHorizontal: 14, minHeight: 52 },
  meta: { flexDirection: 'row', alignItems: 'center', gap: 14, borderRadius: 24, padding: 16 },
  fila: { flexDirection: 'row', alignItems: 'center', gap: 10, backgroundColor: c.blanco, borderRadius: 22, padding: 12, borderWidth: 2, borderColor: c.blanco },
  icono: { width: 52, height: 52, borderRadius: 17, alignItems: 'center', justifyContent: 'center' },
  check: { width: 50, height: 50, borderRadius: 25, borderWidth: 3, alignItems: 'center', justifyContent: 'center', backgroundColor: c.blanco },
});
