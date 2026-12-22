import { createContext, ReactNode, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { AppState } from 'react-native';
import { hoyEn, mover, rango } from './fechas';
import { Aviso, Canje, Familia, Item, Nino, Recompensa, Tarea } from './logica';
import { alRecibir } from './push';
import { mensaje, sb } from './supabase';

type Datos = {
  familia: Familia; ninos: Nino[]; tareas: Record<string, Tarea>; tareaNinos: { tarea_id: string; nino_id: string }[];
  items: Item[]; recompensas: Recompensa[]; canjes: Canje[]; saldos: Record<string, number>; avisos: Aviso[];
};
type Valor = Datos & { hoy: string; desde: string; recargar: () => Promise<void>; hacer: (fn: () => Promise<unknown>, listo?: string) => Promise<boolean> };
const Ctx = createContext<Valor | null>(null);
export const useDatos = () => useContext(Ctx)!;

// La API entrega máximo 1000 filas por consulta.
async function todos(desde: string): Promise<Item[]> {
  const out: Item[] = [];
  for (let i = 0; ; i += 1000) {
    const { data, error } = await sb.from('items')
      .select('id,familia_id,tarea_id,nino_id,periodo,inicio,fin,puntos,estado,vence_at,cierra_at,hecha_at,foto,nota')
      .gte('fin', desde).order('vence_at').order('id').range(i, i + 999);
    if (error) throw error;
    out.push(...(data as Item[]));
    if (data.length < 1000) return out;
  }
}
const lista = async <T,>(q: PromiseLike<{ data: unknown; error: unknown }>) => { const { data, error } = await q; if (error) throw error; return data as T[]; };

async function cargar(): Promise<Datos> {
  const [familia] = await lista<Familia>(sb.from('familias').select('*'));
  if (!familia) throw new Error('SIN_FAMILIA');
  const desde = mover('mes', hoyEn(familia.zona), -1);
  const [ninos, tareas, tareaNinos, items, recompensas, canjes, saldos, avisos] = await Promise.all([
    lista<Nino>(sb.from('ninos').select('*').order('creado_at')),
    lista<Tarea>(sb.from('tareas').select('*').order('creada_at')),
    lista<{ tarea_id: string; nino_id: string }>(sb.from('tarea_ninos').select('*')),
    todos(desde),
    lista<Recompensa>(sb.from('recompensas').select('*').eq('activa', true).order('creada_at')),
    lista<Canje>(sb.from('canjes').select('*').order('creado_at', { ascending: false }).limit(100)),
    lista<{ nino_id: string; puntos: number }>(sb.from('saldos').select('*')),
    lista<Aviso>(sb.from('avisos').select('*').order('creado_at', { ascending: false }).limit(50)),
  ]);
  // Primero lo que vence antes; a igual hora, en el orden en que se agregaron las tareas.
  const orden = new Map(tareas.map((t, i) => [t.id, i]));
  items.sort((a, b) => a.vence_at.localeCompare(b.vence_at) || (orden.get(a.tarea_id) ?? 0) - (orden.get(b.tarea_id) ?? 0));
  return {
    familia, ninos, tareaNinos, items, recompensas, canjes, avisos,
    tareas: Object.fromEntries(tareas.map((t) => [t.id, t])), saldos: Object.fromEntries(saldos.map((s) => [s.nino_id, s.puntos])),
  };
}

export function ProveedorDatos({ children, cargando, avisar, sinFamilia }: {
  children: ReactNode; cargando: (error: string | null, reintentar: () => void) => ReactNode; avisar: (texto: string, malo?: boolean) => void; sinFamilia: () => void;
}) {
  const [datos, setDatos] = useState<Datos | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [hoy, setHoy] = useState('');
  const turno = useRef(0);

  const recargar = useCallback(async () => {
    const yo = ++turno.current;
    try {
      const d = await cargar();
      if (yo !== turno.current) return; // llegó una carga más nueva
      setDatos(d); setHoy(hoyEn(d.familia.zona)); setError(null);
    } catch (e) {
      if (yo !== turno.current) return;
      if ((e as Error).message === 'SIN_FAMILIA') sinFamilia(); else setError(mensaje(e));
    }
  }, [sinFamilia]);

  useEffect(() => {
    recargar();
    let espera: ReturnType<typeof setTimeout>;
    const pronto = () => { clearTimeout(espera); espera = setTimeout(recargar, 400); };
    const canal = sb.channel('cambios');
    for (const table of ['items', 'canjes', 'avisos']) canal.on('postgres_changes', { event: '*', schema: 'public', table }, pronto);
    canal.subscribe();
    const app = AppState.addEventListener('change', (s) => { if (s === 'active') pronto(); });
    const cada = setInterval(pronto, 60000); // por si el tiempo real se cae o cambia el día
    const dejar = alRecibir(pronto);
    return () => { clearTimeout(espera); clearInterval(cada); app.remove(); dejar(); sb.removeChannel(canal); };
  }, [recargar]);

  const hacer = useCallback(async (fn: () => Promise<unknown>, listo?: string) => {
    try { await fn(); await recargar(); if (listo) avisar(listo); return true; }
    catch (e) { avisar(mensaje(e), true); return false; }
  }, [recargar, avisar]);

  const valor = useMemo(() => datos && { ...datos, hoy, desde: rango('mes', mover('mes', hoy, -1))[0], recargar, hacer }, [datos, hoy, recargar, hacer]);
  if (!valor) return cargando(error, recargar);
  return <Ctx.Provider value={valor}>{children}</Ctx.Provider>;
}
