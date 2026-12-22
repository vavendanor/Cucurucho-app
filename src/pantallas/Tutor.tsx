import { useEffect, useState } from 'react';
import { Image, Pressable, ScrollView, Share, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useDatos } from '../datos';
import { fechaLarga, haceCuanto, hora, mover, nombreRango, Periodo, rango, sumar } from '../fechas';
import { avance, cerrada, Item, itemsDe, Nino, racha, Recompensa, Tarea, vencida } from '../logica';
import { rpc, sb } from '../supabase';
import { c, colorDe, f } from '../tema';
import { Boton, Campo, Ficha, Fila, Hoja, Pestanas, Segmento, Sub, T, Tarjeta, Titulo, Trozos, Vacio } from '../ui';
import { Avisos, Campana } from './Avisos';
import { FormNino, FormRecompensa, FormTarea, Hora } from './Formularios';

type Tab = 'avance' | 'tareas' | 'premios' | 'familia';
const PERIODOS: [Periodo, string][] = [['dia', 'Día'], ['semana', 'Semana'], ['mes', 'Mes']];
type Abierto = { que: 'tarea'; x: Tarea | null; p: Periodo } | { que: 'recompensa'; x: Recompensa | null } | { que: 'nino'; x: Nino | null } | null;

export function PanelTutor({ salir, avisosActivos, activarAvisos }: { salir: () => void; avisosActivos: boolean | null; activarAvisos: () => void }) {
  const d = useDatos();
  const m = useSafeAreaInsets();
  const [tab, setTab] = useState<Tab>(d.ninos.length ? 'avance' : 'familia');
  const [verAvisos, setVerAvisos] = useState(false); const [abierto, setAbierto] = useState<Abierto>(null);
  const porRevisar = d.items.filter((i) => i.estado === 'enviada'), porEntregar = d.canjes.filter((x) => x.estado === 'pendiente');
  const cerrar = () => setAbierto(null);
  return (
    <View style={{ flex: 1, backgroundColor: c.fondo }}>
      <View style={[s.cabeza, { paddingTop: m.top + 12 }]}>
        <Titulo style={{ flex: 1 }}>{{ avance: d.familia.nombre, tareas: 'Tareas', premios: 'Recompensas', familia: 'Familia' }[tab]}</Titulo>
        <Campana abrir={() => setVerAvisos(true)} />
      </View>
      <ScrollView key={tab} contentContainerStyle={{ padding: 16, paddingTop: 4, paddingBottom: 32, gap: 20 }}>
        {!d.ninos.length && tab !== 'familia' ? <Vacio emoji="👋" titulo="Primero agrega a los niños" texto="Cada uno tendrá su propio panel con sus tareas."><Boton texto="Agregar niño o niña" onPress={() => setAbierto({ que: 'nino', x: null })} style={{ marginTop: 10 }} /></Vacio>
          : tab === 'avance' ? <Avance porRevisar={porRevisar} porEntregar={porEntregar} irTareas={() => setTab('tareas')} />
            : tab === 'tareas' ? <Tareas abrir={(x, p) => setAbierto({ que: 'tarea', x, p })} />
              : tab === 'premios' ? <Recompensas abrir={(x) => setAbierto({ que: 'recompensa', x })} />
                : <Familia abrir={(x) => setAbierto({ que: 'nino', x })} salir={salir} avisosActivos={avisosActivos} activarAvisos={activarAvisos} />}
      </ScrollView>
      <Pestanas valor={tab} onChange={setTab} opciones={[
        { k: 'avance', emoji: '📊', texto: 'Avance', punto: porRevisar.length + porEntregar.length }, { k: 'tareas', emoji: '✅', texto: 'Tareas' }, { k: 'premios', emoji: '🎁', texto: 'Recompensas' }, { k: 'familia', emoji: '🏠', texto: 'Familia' }]} />
      {abierto?.que === 'tarea' ? <FormTarea tarea={abierto.x} periodo={abierto.p} cerrar={cerrar} /> : null}
      {abierto?.que === 'recompensa' ? <FormRecompensa recompensa={abierto.x} cerrar={cerrar} /> : null}
      {abierto?.que === 'nino' ? <FormNino nino={abierto.x} cerrar={cerrar} /> : null}
      <Avisos abierta={verAvisos} cerrar={() => setVerAvisos(false)} />
    </View>
  );
}

function Avance({ porRevisar, porEntregar, irTareas }: { porRevisar: Item[]; porEntregar: ReturnType<typeof useDatos>['canjes']; irTareas: () => void }) {
  const d = useDatos();
  const [p, setP] = useState<Periodo>('dia'); const [dia, setDia] = useState(d.hoy); const [ver, setVer] = useState<Nino | null>(null); const [revisar, setRevisar] = useState<Item | null>(null);
  const nino = (id: string) => d.ninos.find((n) => n.id === id);
  const limite = sumar(d.hoy, 14);
  const puede = (n: 1 | -1) => { const [a, b] = rango(p, mover(p, dia, n)); return n === 1 ? a <= limite : b >= d.desde; };
  if (!Object.values(d.tareas).some((t) => t.activa) && !porRevisar.length && !porEntregar.length)
    return <Vacio emoji="📝" titulo="Agrega la primera tarea" texto="Aquí verás cómo va cada niño por día, semana y mes."><Boton texto="Ir a Tareas" onPress={irTareas} style={{ marginTop: 10 }} /></Vacio>;
  return (
    <>
      {porRevisar.length ? <View style={{ gap: 10 }}>
        <View style={s.entre}><Sub>Por revisar</Sub>{porRevisar.length > 1 ? <Boton chico suave texto={`Aprobar las ${porRevisar.length}`} onPress={() => d.hacer(() => rpc('aprobar_items', { p_ids: porRevisar.map((i) => i.id) }), 'Todas aprobadas')} /> : null}</View>
        {porRevisar.map((i) => { const t = d.tareas[i.tarea_id], n = nino(i.nino_id); return t && n ? (
          <Tarjeta key={i.id} style={s.linea}>
            <Pressable accessibilityRole="button" accessibilityLabel={`Revisar ${t.titulo} de ${n.nombre}`} onPress={() => setRevisar(i)} style={{ flex: 1, flexDirection: 'row', alignItems: 'center', gap: 12 }}>
              <View style={[s.icono, { backgroundColor: colorDe(n.color).claro }]}><Text style={{ fontSize: 25 }}>{t.emoji}</Text></View>
              <View style={{ flex: 1 }}><T style={{ fontFamily: f.fuerte }}>{t.titulo}</T><T style={s.gris}>{n.nombre}, {haceCuanto(i.hecha_at!)}{i.foto ? '  📷 con foto' : ''}</T></View>
            </Pressable>
            <Boton chico color={c.ok} texto="Aprobar" onPress={() => d.hacer(() => rpc('aprobar_items', { p_ids: [i.id] }), `+${i.puntos} puntos para ${n.nombre}`)} />
          </Tarjeta>) : null; })}
      </View> : null}
      {porEntregar.length ? <View style={{ gap: 10 }}><Sub>Recompensas por entregar</Sub>{porEntregar.map((x) => (
        <Tarjeta key={x.id} style={{ backgroundColor: c.solFondo }}>
          <View style={s.linea2}><Text style={{ fontSize: 32 }}>{x.emoji}</Text><View style={{ flex: 1 }}><T style={{ fontFamily: f.fuerte }}>{x.titulo}</T><T>{nino(x.nino_id)?.nombre} {x.costo ? `la canjeó por ${x.costo} puntos` : 'la ganó cumpliendo sus tareas'}</T></View></View>
          <View style={{ flexDirection: 'row', gap: 8 }}><Boton chico style={{ flex: 1 }} texto="Ya la entregué" onPress={() => d.hacer(() => rpc('resolver_canje', { p_id: x.id, p_entregar: true }), 'Entregada')} />
            <Boton chico suave color={c.alerta} texto="Cancelar" onPress={() => d.hacer(() => rpc('resolver_canje', { p_id: x.id, p_entregar: false }), x.costo ? 'Cancelada, le devolvimos sus puntos' : 'Cancelada')} /></View>
        </Tarjeta>))}</View> : null}
      <View style={{ gap: 12 }}>
        <Segmento opciones={PERIODOS} valor={p} onChange={(x) => { setP(x); setDia(d.hoy); }} />
        <View style={s.entre}>
          <Flecha texto="‹" etiqueta="Anterior" activa={puede(-1)} onPress={() => setDia(mover(p, dia, -1))} />
          <Sub>{nombreRango(p, dia, d.hoy)}</Sub>
          <Flecha texto="›" etiqueta="Siguiente" activa={puede(1)} onPress={() => setDia(mover(p, dia, 1))} />
        </View>
        {d.ninos.map((n) => {
          const l = itemsDe(d.items, n.id, p, dia), v = avance(l), col = colorDe(n.color), dias = racha(d.items, n.id, d.hoy);
          return (
            <Pressable key={n.id} accessibilityRole="button" accessibilityLabel={`Ver tareas de ${n.nombre}`} onPress={() => setVer(n)}>
              <Tarjeta>
                <View style={s.linea2}>
                  <View style={[s.icono, { backgroundColor: col.claro, borderRadius: 26 }]}><Text style={{ fontSize: 28 }}>{n.emoji}</Text></View>
                  <View style={{ flex: 1 }}><Sub>{n.nombre}</Sub><T style={s.gris}>⭐ {d.saldos[n.id] ?? 0}   🔥 {dias} {dias === 1 ? 'día' : 'días'}</T></View>
                  {v.total ? <Text style={{ fontFamily: f.titulo, fontSize: 24, color: col.fuerte }}>{v.listas}<Text style={{ fontSize: 17, color: c.suave }}> de {v.total}</Text></Text> : null}
                </View>
                {v.total ? <Trozos total={v.total} listas={v.listas} color={col.fuerte} /> : <T style={s.gris}>Sin tareas en estas fechas.</T>}
              </Tarjeta>
            </Pressable>
          );
        })}
      </View>
      {ver ? <VerNino n={ver} p={p} dia={dia} cerrar={() => setVer(null)} /> : null}
      {revisar ? <Revisar i={revisar} cerrar={() => setRevisar(null)} /> : null}
    </>
  );
}
const Flecha = ({ texto, etiqueta, activa, onPress }: { texto: string; etiqueta: string; activa: boolean; onPress: () => void }) => (
  <Pressable accessibilityRole="button" accessibilityLabel={etiqueta} disabled={!activa} accessibilityState={{ disabled: !activa }} onPress={onPress} style={[s.flecha, !activa && { opacity: 0.35 }]}><Text style={{ fontFamily: f.titulo, fontSize: 28, lineHeight: 34, color: c.marca }}>{texto}</Text></Pressable>
);

function VerNino({ n, p, dia, cerrar }: { n: Nino; p: Periodo; dia: string; cerrar: () => void }) {
  const d = useDatos();
  const [puntos, setPuntos] = useState(''); const [motivo, setMotivo] = useState('');
  const l = itemsDe(d.items, n.id, p, dia);
  const dias = [...new Set(l.map((i) => (i.periodo === 'dia' ? i.fin : i.periodo)))];
  const titulo = (k: string) => (k === 'semana' ? 'De la semana' : k === 'mes' ? 'Del mes' : fechaLarga(k));
  return (
    <Hoja abierta cerrar={cerrar} titulo={`${n.emoji} ${n.nombre}`}>
      <T style={{ fontFamily: f.fuerte, color: c.suave }}>{nombreRango(p, dia, d.hoy)}</T>
      {dias.length ? dias.map((k) => <View key={k} style={{ gap: 8 }}>
        <Sub>{titulo(k)}</Sub>
        {l.filter((i) => (i.periodo === 'dia' ? i.fin : i.periodo) === k).map((i) => { const t = d.tareas[i.tarea_id]; const [txt, color] = estado(i, d.hoy); return t ? (
          <Tarjeta key={i.id} style={s.linea}><Text style={{ fontSize: 24 }}>{t.emoji}</Text><T style={{ flex: 1, fontFamily: f.fuerte }}>{t.titulo}</T><T style={{ color, fontFamily: f.fuerte, fontSize: 14 }}>{txt}</T></Tarjeta>) : null; })}
      </View>) : <Vacio emoji="🗓️" titulo="Sin tareas" texto="No hay nada en estas fechas." />}
      <Tarjeta style={{ gap: 14 }}><Sub>Dar puntos extra</Sub>
        <Fila>{['5', '10', '20', '50'].map((x) => <Ficha key={x} texto={`+${x}`} activa={puntos === x} onPress={() => setPuntos(x)} />)}</Fila>
        <Campo etiqueta="¿Por qué?" value={motivo} onChangeText={setMotivo} placeholder="Ayudó sin que se lo pidieran" maxLength={80} />
        <Boton texto="Dar puntos" onPress={async () => { if (await d.hacer(() => { if (!puntos) throw new Error('Elige cuántos puntos.'); return rpc('dar_puntos', { p_nino: n.id, p_puntos: +puntos, p_motivo: motivo }); }, `+${puntos} puntos para ${n.nombre}`)) cerrar(); }} /></Tarjeta>
    </Hoja>
  );
}
const estado = (i: Item, hoy: string): [string, string] =>
  i.estado === 'aprobada' ? ['Hecha', c.ok] : i.estado === 'enviada' ? ['Por revisar', '#8A5A00'] : cerrada(i) ? ['No la hizo', c.alerta] : vencida(i) ? ['Atrasada', c.alerta] : i.inicio > hoy ? ['Próxima', c.suave] : ['Pendiente', c.suave];

function Revisar({ i, cerrar }: { i: Item; cerrar: () => void }) {
  const d = useDatos();
  const t = d.tareas[i.tarea_id], n = d.ninos.find((x) => x.id === i.nino_id);
  const [nota, setNota] = useState(''); const [foto, setFoto] = useState<string | null>(null);
  useEffect(() => { if (i.foto) sb.storage.from('fotos').createSignedUrl(i.foto, 600).then(({ data }) => setFoto(data?.signedUrl ?? null)); }, [i.foto]);
  return (
    <Hoja abierta cerrar={cerrar} titulo={t.titulo} pie={<><Boton color={c.ok} texto={`Aprobar y dar ${i.puntos} puntos`} onPress={async () => { if (await d.hacer(() => rpc('aprobar_items', { p_ids: [i.id] }), 'Aprobada')) cerrar(); }} />
      <Boton suave color={c.alerta} texto="Pedir que la corrija" onPress={async () => { if (await d.hacer(() => rpc('devolver_item', { p_id: i.id, p_nota: nota }), `Le avisamos a ${n?.nombre}`)) cerrar(); }} /></>}>
      <T>{n?.emoji} {n?.nombre} la marcó {haceCuanto(i.hecha_at!)}.</T>
      {i.foto ? foto ? <Image source={{ uri: foto }} accessibilityLabel="Foto de la tarea terminada" style={{ width: '100%', aspectRatio: 3 / 4, borderRadius: 22, backgroundColor: c.linea }} resizeMode="cover" /> : <T style={s.gris}>Cargando la foto...</T> : null}
      <Campo etiqueta="Si falta algo, dile qué (opcional)" value={nota} onChangeText={setNota} placeholder="Falta guardar los zapatos" maxLength={200} />
    </Hoja>
  );
}

const DIAS = ['lun', 'mar', 'mié', 'jue', 'vie', 'sáb', 'dom'];
function resumen(t: Tarea) {
  const dias = !t.repite ? (t.periodo === 'dia' ? fechaLarga(t.fecha_inicio) : 'Una sola vez') : t.periodo === 'semana' ? 'Todas las semanas' : t.periodo === 'mes' ? 'Todos los meses' : t.dias_semana.length === 7 ? 'Todos los días' : t.dias_semana.join() === '1,2,3,4,5' ? 'Lunes a viernes' : t.dias_semana.map((x) => DIAS[x - 1]).join(', ');
  const h = t.hora_desde && t.hora_hasta ? `${hora(t.hora_desde)} a ${hora(t.hora_hasta)}` : t.hora_hasta ? `antes de ${hora(t.hora_hasta)}` : t.hora_desde ? `desde ${hora(t.hora_desde)}` : '';
  return [dias, h].filter(Boolean).join(', ');
}
function Tareas({ abrir }: { abrir: (t: Tarea | null, p: Periodo) => void }) {
  const d = useDatos();
  const [p, setP] = useState<Periodo>('dia');
  // Las de una sola vez desaparecen de la lista cuando su fecha ya pasó.
  const l = Object.values(d.tareas).filter((t) => t.activa && t.periodo === p && (t.repite || rango(p, t.fecha_inicio)[1] >= d.hoy))
    .sort((a, b) => (a.hora_desde ?? a.hora_hasta ?? '99').localeCompare(b.hora_desde ?? b.hora_hasta ?? '99'));
  return (
    <>
      <Segmento opciones={PERIODOS} valor={p} onChange={setP} />
      <Boton texto="+ Agregar tarea" onPress={() => abrir(null, p)} />
      {l.length ? <View style={{ gap: 10 }}>{l.map((t) => (
        <Pressable key={t.id} accessibilityRole="button" accessibilityLabel={`Editar ${t.titulo}`} onPress={() => abrir(t, p)}><Tarjeta style={s.linea}>
          <View style={[s.icono, { backgroundColor: c.fondo }]}><Text style={{ fontSize: 25 }}>{t.emoji}</Text></View>
          <View style={{ flex: 1 }}><T style={{ fontFamily: f.fuerte }}>{t.titulo}</T><T style={s.gris}>{resumen(t)}</T></View>
          <View style={{ alignItems: 'flex-end' }}><Text style={{ fontSize: 20 }}>{d.ninos.filter((n) => d.tareaNinos.some((x) => x.tarea_id === t.id && x.nino_id === n.id)).map((n) => n.emoji).join(' ')}</Text><T style={{ fontFamily: f.fuerte, fontSize: 14 }}>{t.puntos} ⭐</T></View>
        </Tarjeta></Pressable>))}</View> : <Vacio emoji="📝" titulo="Nada por aquí" texto={p === 'dia' ? 'Agrega tareas con día y hora, como hacer la cama antes de las 10.' : p === 'semana' ? 'Agrega tareas con plazo hasta el domingo, como ordenar la pieza.' : 'Agrega tareas con plazo hasta fin de mes, como terminar un libro.'} />}
    </>
  );
}

function Recompensas({ abrir }: { abrir: (r: Recompensa | null) => void }) {
  const d = useDatos();
  const cuantas = (r: Recompensa) => (r.tipo === 'puntos' ? `Cuesta ${r.costo} puntos` : `${r.porcentaje === 100 ? 'Todas las tareas' : `${r.porcentaje / 10} de cada 10 tareas`} ${{ dia: 'del día', semana: 'de la semana', mes: 'del mes' }[r.periodo!]}`);
  return (
    <>
      <Boton texto="+ Agregar recompensa" onPress={() => abrir(null)} />
      {d.recompensas.length ? <View style={{ gap: 10 }}>{d.recompensas.map((r) => { const n = d.ninos.find((x) => x.id === r.nino_id); return (
        <Pressable key={r.id} accessibilityRole="button" accessibilityLabel={`Editar ${r.titulo}`} onPress={() => abrir(r)}><Tarjeta style={s.linea}>
          <View style={[s.icono, { backgroundColor: c.solFondo }]}><Text style={{ fontSize: 25 }}>{r.emoji}</Text></View>
          <View style={{ flex: 1 }}><T style={{ fontFamily: f.fuerte }}>{r.titulo}</T><T style={s.gris}>{cuantas(r)}</T></View>
          <Text style={{ fontSize: 20 }}>{n ? n.emoji : d.ninos.map((x) => x.emoji).join(' ')}</Text></Tarjeta></Pressable>); })}</View>
        : <Vacio emoji="🎁" titulo="¿Qué se pueden ganar?" texto="Por ejemplo, ir al parque si cumplen todas las tareas de la semana." />}
    </>
  );
}

function Familia({ abrir, salir, avisosActivos, activarAvisos }: { abrir: (n: Nino | null) => void; salir: () => void; avisosActivos: boolean | null; activarAvisos: () => void }) {
  const d = useDatos();
  const cambiar = (x: object) => d.hacer(async () => { const { error } = await sb.from('familias').update(x).eq('id', d.familia.id); if (error) throw error; }, 'Hora guardada');
  return (
    <>
      <View style={{ gap: 10 }}>
        <Sub>Niños</Sub>
        {d.ninos.map((n) => <Pressable key={n.id} accessibilityRole="button" accessibilityLabel={`Editar a ${n.nombre}`} onPress={() => abrir(n)}><Tarjeta style={[s.linea, { backgroundColor: colorDe(n.color).fuerte }]}>
          <View style={[s.icono, { backgroundColor: colorDe(n.color).claro, borderRadius: 26 }]}><Text style={{ fontSize: 28 }}>{n.emoji}</Text></View><View style={{ flex: 1 }}><Sub style={{ color: c.blanco }}>{n.nombre}</Sub>{n.apodo ? <T style={{ color: c.blanco }}>Le dicen {n.apodo}</T> : null}</View><T style={{ color: c.blanco, fontFamily: f.fuerte }}>Editar</T></Tarjeta></Pressable>)}
        <Boton suave={!!d.ninos.length} texto="+ Agregar niño o niña" onPress={() => abrir(null)} />
      </View>
      {d.ninos.length ? <Tarjeta style={{ alignItems: 'center', padding: 20 }}>
        <T style={{ textAlign: 'center' }}>En el teléfono de cada niño, instala la app, toca “Soy niño o niña” y escribe este código:</T>
        <Text selectable style={{ fontFamily: f.titulo, fontSize: 40, letterSpacing: 6, color: c.marca }}>{d.familia.codigo}</Text>
        <Boton chico suave texto="Compartir código" onPress={() => Share.share({ message: `Código de nuestra familia en Cucurucho: ${d.familia.codigo}` }).catch(() => {})} />
      </Tarjeta> : null}
      {avisosActivos === false ? <Tarjeta style={{ backgroundColor: c.alertaFondo }}><T style={{ fontFamily: f.fuerte }}>Las notificaciones están apagadas en este teléfono</T><T>Actívalas para saber cuando completen una tarea.</T><Boton chico texto="Activar notificaciones" onPress={activarAvisos} /></Tarjeta> : null}
      <View style={{ gap: 16 }}>
        <Sub>Horas de los avisos</Sub>
        <Hora etiqueta="En la mañana, las tareas del día" desde="06:00" hasta="11:00" valor={hora(d.familia.hora_manana)} onChange={(h) => cambiar({ hora_manana: h })} />
        <Hora etiqueta="En la tarde, lo que falta" desde="16:00" hasta="21:30" valor={hora(d.familia.hora_tarde)} onChange={(h) => cambiar({ hora_tarde: h })} />
      </View>
      <Boton suave texto="Cerrar sesión" onPress={salir} />
    </>
  );
}

const s = StyleSheet.create({
  cabeza: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 18, paddingBottom: 12 },
  linea: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 14 },
  linea2: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  entre: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', minHeight: 44 },
  icono: { width: 50, height: 50, borderRadius: 16, alignItems: 'center', justifyContent: 'center' },
  flecha: { width: 48, height: 48, borderRadius: 24, backgroundColor: c.blanco, alignItems: 'center', justifyContent: 'center' },
  gris: { color: c.suave, fontSize: 15 },
});
