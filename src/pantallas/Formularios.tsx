import { useState } from 'react';
import { Pressable, ScrollView, Switch, Text, View } from 'react-native';
import { useDatos } from '../datos';
import { fechaLarga, hora, Periodo, sumar } from '../fechas';
import { Nino, Recompensa, Tarea } from '../logica';
import { rpc, sb } from '../supabase';
import { c, caras, colores, emojisRecompensa, emojisTarea, f, ideasRecompensas, ideasTareas } from '../tema';
import { Boton, Campo, Confirmar, Ficha, Fila, Grupo, Hoja, Segmento, T, Tarjeta } from '../ui';

const HORAS = Array.from({ length: 34 }, (_, i) => `${String(6 + (i >> 1)).padStart(2, '0')}:${i % 2 ? '30' : '00'}`); // 06:00 a 22:30
export function Hora({ etiqueta, valor, onChange, desde = '06:00', hasta = '22:30', nada }: { etiqueta: string; valor: string | null; onChange: (h: string | null) => void; desde?: string; hasta?: string; nada?: string }) {
  const ops = HORAS.filter((h) => h >= desde && h <= hasta);
  return (
    <Grupo etiqueta={etiqueta}>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} keyboardShouldPersistTaps="handled" contentOffset={{ x: Math.max(0, ops.indexOf(valor ?? '') * 78 - 60), y: 0 }} contentContainerStyle={{ gap: 8 }}>
        {nada ? <Ficha texto={nada} activa={!valor} onPress={() => onChange(null)} /> : null}
        {ops.map((h) => <Ficha key={h} texto={h} activa={valor === h} onPress={() => onChange(h)} />)}
      </ScrollView>
    </Grupo>
  );
}
export const Emojis = ({ lista, valor, onChange }: { lista: readonly string[]; valor: string; onChange: (e: string) => void }) => (
  <Fila>{(lista.includes(valor) ? lista : [valor, ...lista]).map((e) => (
    <Pressable key={e} accessibilityRole="button" accessibilityLabel={`Dibujo ${e}`} accessibilityState={{ selected: e === valor }} onPress={() => onChange(e)}
      style={{ width: 48, height: 48, borderRadius: 16, alignItems: 'center', justifyContent: 'center', backgroundColor: c.blanco, borderWidth: 3, borderColor: e === valor ? c.marca : c.blanco }}><Text style={{ fontSize: 25 }}>{e}</Text></Pressable>))}</Fila>
);
const Interruptor = ({ titulo, texto, valor, onChange }: { titulo: string; texto: string; valor: boolean; onChange: (v: boolean) => void }) => (
  <Tarjeta style={{ flexDirection: 'row', alignItems: 'center' }}><View style={{ flex: 1 }}><T style={{ fontFamily: f.fuerte }}>{titulo}</T><T style={{ fontSize: 14, lineHeight: 19, color: c.suave }}>{texto}</T></View>
    <Switch accessibilityLabel={titulo} value={valor} onValueChange={onChange} trackColor={{ true: c.marca, false: '#B9BDD6' }} thumbColor={c.blanco} /></Tarjeta>
);
const PERIODOS: [Periodo, string][] = [['dia', 'Día'], ['semana', 'Semana'], ['mes', 'Mes']];
const numero = (x: string) => x.replace(/\D/g, '');

export function FormTarea({ tarea, periodo, cerrar }: { tarea: Tarea | null; periodo: Periodo; cerrar: () => void }) {
  const d = useDatos();
  const [t, setT] = useState(() => ({
    titulo: tarea?.titulo ?? '', emoji: tarea?.emoji ?? '⭐', detalle: tarea?.detalle ?? '', puntos: String(tarea?.puntos ?? 10), periodo: tarea?.periodo ?? periodo,
    repite: tarea?.repite ?? true, dias: tarea?.dias_semana ?? [1, 2, 3, 4, 5, 6, 7], inicio: tarea?.fecha_inicio ?? d.hoy, fin: tarea?.fecha_fin ?? null,
    desde: hora(tarea?.hora_desde) || null, hasta: hora(tarea?.hora_hasta) || null, revision: tarea?.requiere_revision ?? true, foto: tarea?.pide_foto ?? false,
    ninos: tarea ? d.tareaNinos.filter((x) => x.tarea_id === tarea.id).map((x) => x.nino_id) : d.ninos.map((n) => n.id),
  }));
  const [borrar, setBorrar] = useState(false); const [falta, setFalta] = useState('');
  const pon = (x: Partial<typeof t>) => { setFalta(''); setT((v) => ({ ...v, ...x })); };
  const alternar = <V,>(l: V[], v: V) => (l.includes(v) ? l.filter((x) => x !== v) : [...l, v]);
  const nombre = t.periodo === 'dia' ? 'día' : t.periodo;
  // Si la tarea de una sola vez ya pasó, al guardarla de nuevo parte hoy.
  const inicio = t.repite ? t.inicio : t.inicio < d.hoy ? d.hoy : t.inicio;

  const guardar = async () => {
    if (!t.titulo.trim()) return setFalta('Escribe qué hay que hacer.');
    if (!t.ninos.length) return setFalta('Elige al menos un niño.');
    if (t.periodo === 'dia' && t.repite && !t.dias.length) return setFalta('Elige al menos un día.');
    if (t.periodo === 'dia' && t.desde && t.hasta && t.hasta <= t.desde) return setFalta('La hora de término va después de la de inicio.');
    const conHora = t.periodo === 'dia';
    if (await d.hacer(() => rpc('guardar_tarea', { p: {
      id: tarea?.id ?? null, titulo: t.titulo, emoji: t.emoji, detalle: t.detalle, puntos: Math.min(1000, +t.puntos || 0), periodo: t.periodo, repite: t.repite, dias_semana: t.dias,
      fecha_inicio: inicio, fecha_fin: t.repite ? t.fin : null, hora_desde: conHora ? t.desde : null, hora_hasta: conHora ? t.hasta : null, requiere_revision: t.revision, pide_foto: t.foto, ninos: t.ninos,
    } }), tarea ? 'Cambios guardados' : 'Tarea agregada')) cerrar();
  };
  return (
    <Hoja abierta cerrar={cerrar} titulo={tarea ? 'Editar tarea' : 'Nueva tarea'} pie={<>{falta ? <T style={{ color: c.alerta, fontFamily: f.fuerte }}>{falta}</T> : null}<Boton texto={tarea ? 'Guardar cambios' : 'Agregar tarea'} onPress={guardar} /></>}>
      <Campo etiqueta="¿Qué hay que hacer?" value={t.titulo} onChangeText={(titulo) => pon({ titulo })} maxLength={80} placeholder="Hacer la cama" />
      {!tarea && !t.titulo ? <Grupo etiqueta="Ideas rápidas"><Fila>{ideasTareas.map(([e, x]) => <Ficha key={x} texto={`${e} ${x}`} onPress={() => pon({ titulo: x, emoji: e })} />)}</Fila></Grupo> : null}
      <Grupo etiqueta="¿Para quién?"><Fila>{d.ninos.map((n) => <Ficha key={n.id} texto={`${n.emoji} ${n.nombre}`} activa={t.ninos.includes(n.id)} onPress={() => pon({ ninos: alternar(t.ninos, n.id) })} />)}</Fila></Grupo>
      <Grupo etiqueta="Plazo para hacerla"><Segmento opciones={PERIODOS} valor={t.periodo} onChange={(x) => pon({ periodo: x })} /></Grupo>
      <Grupo etiqueta="¿Se repite?"><Fila><Ficha texto={t.periodo === 'mes' ? 'Todos los meses' : t.periodo === 'semana' ? 'Todas las semanas' : 'Se repite'} activa={t.repite} onPress={() => pon({ repite: true })} /><Ficha texto="Una sola vez" activa={!t.repite} onPress={() => pon({ repite: false })} /></Fila></Grupo>
      {t.periodo === 'dia' && t.repite ? <Grupo etiqueta="¿Qué días?"><View style={{ flexDirection: 'row', gap: 5 }}>{['L', 'M', 'M', 'J', 'V', 'S', 'D'].map((x, k) => {
        const si = t.dias.includes(k + 1);
        return <Pressable key={k} accessibilityRole="button" accessibilityLabel={['Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado', 'Domingo'][k]} accessibilityState={{ selected: si }} onPress={() => pon({ dias: alternar(t.dias, k + 1).sort() })}
          style={{ flex: 1, height: 46, borderRadius: 14, alignItems: 'center', justifyContent: 'center', backgroundColor: si ? c.marca : c.blanco, borderWidth: 2, borderColor: si ? c.marca : c.linea }}><Text style={{ fontFamily: f.fuerte, fontSize: 16, color: si ? c.blanco : c.tinta }}>{x}</Text></Pressable>;
      })}</View></Grupo> : null}
      {t.periodo === 'dia' && !t.repite ? <Grupo etiqueta="¿Cuándo?"><ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }}>{Array.from({ length: 14 }, (_, k) => sumar(d.hoy, k)).map((x, k) =>
        <Ficha key={x} texto={k === 0 ? 'Hoy' : k === 1 ? 'Mañana' : fechaLarga(x).replace(/ de (...).*/, ' $1')} activa={inicio === x} onPress={() => pon({ inicio: x })} />)}</ScrollView></Grupo> : null}
      {t.periodo === 'dia' ? <><Hora etiqueta="Desde qué hora" nada="Cualquiera" valor={t.desde} onChange={(desde) => pon({ desde })} /><Hora etiqueta="Hasta qué hora" nada="Todo el día" valor={t.hasta} onChange={(hasta) => pon({ hasta })} /></> : null}
      <Campo etiqueta="Puntos que gana" value={t.puntos} onChangeText={(x) => pon({ puntos: numero(x) })} keyboardType="number-pad" maxLength={4} />
      <Interruptor titulo="Revisarla antes de dar los puntos" texto="Si lo apagas, cuenta apenas la marcan." valor={t.revision} onChange={(revision) => pon({ revision })} />
      <Interruptor titulo="Pedir una foto" texto="Tiene que mandar una foto al terminar." valor={t.foto} onChange={(foto) => pon({ foto })} />
      <Campo etiqueta="Detalles (opcional)" value={t.detalle} onChangeText={(detalle) => pon({ detalle })} multiline maxLength={300} placeholder="Con la almohada y el peluche en su lugar" />
      <Grupo etiqueta="Dibujo"><Emojis lista={emojisTarea} valor={t.emoji} onChange={(emoji) => pon({ emoji })} /></Grupo>
      {tarea ? <Boton suave color={c.alerta} texto="Eliminar tarea" onPress={() => setBorrar(true)} /> : null}
      {borrar ? <Confirmar texto="¿Eliminar esta tarea?" detalle={`"${tarea!.titulo}" deja de aparecer. Lo que ya hicieron de cada ${nombre} y sus puntos se conservan.`} accion="Eliminar" no={() => setBorrar(false)}
        si={async () => { if (await d.hacer(() => rpc('borrar_tarea', { p_id: tarea!.id }), 'Tarea eliminada')) cerrar(); }} /> : null}
    </Hoja>
  );
}

export function FormRecompensa({ recompensa, cerrar }: { recompensa: Recompensa | null; cerrar: () => void }) {
  const d = useDatos();
  const [r, setR] = useState({ titulo: recompensa?.titulo ?? '', emoji: recompensa?.emoji ?? '🎁', tipo: recompensa?.tipo ?? ('meta' as 'meta' | 'puntos'), periodo: recompensa?.periodo ?? ('semana' as Periodo), porcentaje: recompensa?.porcentaje ?? 100, costo: String(recompensa?.costo ?? 100), nino: recompensa?.nino_id ?? null });
  const [borrar, setBorrar] = useState(false); const [falta, setFalta] = useState('');
  const pon = (x: Partial<typeof r>) => { setFalta(''); setR((v) => ({ ...v, ...x })); };
  const escribir = async (x: Record<string, unknown>) => {
    const { error } = recompensa ? await sb.from('recompensas').update(x).eq('id', recompensa.id) : await sb.from('recompensas').insert({ ...x, familia_id: d.familia.id });
    if (error) throw error;
  };
  const guardar = async () => {
    if (!r.titulo.trim()) return setFalta('Escribe cuál es la recompensa.');
    if (r.tipo === 'puntos' && !+r.costo) return setFalta('Escribe cuántos puntos cuesta.');
    if (await d.hacer(() => escribir({ titulo: r.titulo.trim(), emoji: r.emoji, tipo: r.tipo, nino_id: r.nino, porcentaje: r.porcentaje, periodo: r.tipo === 'meta' ? r.periodo : null, costo: r.tipo === 'puntos' ? +r.costo : null }), 'Recompensa guardada')) cerrar();
  };
  return (
    <Hoja abierta cerrar={cerrar} titulo={recompensa ? 'Editar recompensa' : 'Nueva recompensa'} pie={<>{falta ? <T style={{ color: c.alerta, fontFamily: f.fuerte }}>{falta}</T> : null}<Boton texto="Guardar recompensa" onPress={guardar} /></>}>
      <Campo etiqueta="¿Qué van a ganar?" value={r.titulo} onChangeText={(titulo) => pon({ titulo })} maxLength={80} placeholder="Ir al parque" />
      {!recompensa && !r.titulo ? <Grupo etiqueta="Ideas rápidas"><Fila>{ideasRecompensas.map(([e, x]) => <Ficha key={x} texto={`${e} ${x}`} onPress={() => pon({ titulo: x, emoji: e })} />)}</Fila></Grupo> : null}
      <Grupo etiqueta="¿Cómo se gana?"><Segmento opciones={[['meta', 'Con sus tareas'], ['puntos', 'Con puntos']]} valor={r.tipo} onChange={(tipo) => pon({ tipo })} /></Grupo>
      {r.tipo === 'meta' ? <>
        <Grupo etiqueta="Cumpliendo las tareas de"><Segmento opciones={[['dia', 'Un día'], ['semana', 'La semana'], ['mes', 'El mes']]} valor={r.periodo} onChange={(periodo) => pon({ periodo })} /></Grupo>
        <Grupo etiqueta="¿Cuántas tiene que cumplir?" ayuda="Se la gana cada vez que lo logra, y te avisamos para que la entregues."><Fila>{[[100, 'Todas'], [90, '9 de cada 10'], [80, '8 de cada 10'], [70, '7 de cada 10']].map(([n, x]) => <Ficha key={n} texto={String(x)} activa={r.porcentaje === n} onPress={() => pon({ porcentaje: n as number })} />)}</Fila></Grupo>
      </> : <Campo etiqueta="¿Cuántos puntos cuesta?" value={r.costo} onChangeText={(x) => pon({ costo: numero(x) })} keyboardType="number-pad" maxLength={5} ayuda="El niño la pide desde su app cuando junta los puntos." />}
      <Grupo etiqueta="¿Para quién?"><Fila><Ficha texto="Para todos" activa={!r.nino} onPress={() => pon({ nino: null })} />{d.ninos.map((n) => <Ficha key={n.id} texto={`${n.emoji} ${n.nombre}`} activa={r.nino === n.id} onPress={() => pon({ nino: n.id })} />)}</Fila></Grupo>
      <Grupo etiqueta="Dibujo"><Emojis lista={emojisRecompensa} valor={r.emoji} onChange={(emoji) => pon({ emoji })} /></Grupo>
      {recompensa ? <Boton suave color={c.alerta} texto="Eliminar recompensa" onPress={() => setBorrar(true)} /> : null}
      {borrar ? <Confirmar texto="¿Eliminar esta recompensa?" detalle="Las que ya ganaron siguen pendientes de entregar." accion="Eliminar" no={() => setBorrar(false)}
        si={async () => { if (await d.hacer(() => escribir({ activa: false }), 'Recompensa eliminada')) cerrar(); }} /> : null}
    </Hoja>
  );
}

export function FormNino({ nino, cerrar }: { nino: Nino | null; cerrar: () => void }) {
  const d = useDatos();
  const usados = d.ninos.map((n) => n.color);
  const [n, setN] = useState({ nombre: nino?.nombre ?? '', emoji: nino?.emoji ?? caras[d.ninos.length % caras.length], color: nino?.color ?? Object.keys(colores).find((k) => !usados.includes(k)) ?? 'mora', pin: '' });
  const [borrar, setBorrar] = useState(false); const [falta, setFalta] = useState('');
  const pon = (x: Partial<typeof n>) => { setFalta(''); setN((v) => ({ ...v, ...x })); };
  const guardar = async () => {
    if (!n.nombre.trim()) return setFalta('Escribe su nombre.');
    if (n.pin.length !== 4 && (!nino || n.pin)) return setFalta('El PIN tiene 4 números.');
    if (await d.hacer(() => rpc('guardar_nino', { p_id: nino?.id ?? null, p_nombre: n.nombre, p_emoji: n.emoji, p_color: n.color, p_pin: n.pin || null }), 'Guardado')) cerrar();
  };
  return (
    <Hoja abierta cerrar={cerrar} titulo={nino ? nino.nombre : 'Agregar niño o niña'} pie={<>{falta ? <T style={{ color: c.alerta, fontFamily: f.fuerte }}>{falta}</T> : null}<Boton texto="Guardar" onPress={guardar} /></>}>
      <Campo etiqueta="Nombre" value={n.nombre} onChangeText={(nombre) => pon({ nombre })} maxLength={40} placeholder="Su nombre o apodo" />
      <Campo etiqueta={nino ? 'PIN nuevo (opcional)' : 'PIN de 4 números'} value={n.pin} onChangeText={(x) => pon({ pin: numero(x) })} keyboardType="number-pad" maxLength={4} placeholder={nino ? 'Déjalo vacío para no cambiarlo' : '4 números que recuerde'}
        ayuda={nino ? 'Si lo cambias, tendrá que volver a entrar en su teléfono.' : 'Con este PIN entra a su panel.'} />
      <Grupo etiqueta="Su dibujo"><Emojis lista={caras} valor={n.emoji} onChange={(emoji) => pon({ emoji })} /></Grupo>
      <Grupo etiqueta="Su color"><Fila>{Object.entries(colores).map(([k, x]) => <Ficha key={k} texto={x.nombre} color={x.fuerte} activa={n.color === k} onPress={() => pon({ color: k })} />)}</Fila></Grupo>
      {nino ? <Boton suave color={c.alerta} texto={`Quitar a ${nino.nombre}`} onPress={() => setBorrar(true)} /> : null}
      {borrar ? <Confirmar texto={`¿Quitar a ${nino!.nombre}?`} detalle="Se borran sus tareas, puntos y recompensas. No se puede deshacer." accion="Quitar" no={() => setBorrar(false)}
        si={async () => { if (await d.hacer(() => rpc('borrar_nino', { p_id: nino!.id }), 'Listo')) cerrar(); }} /> : null}
    </Hoja>
  );
}
