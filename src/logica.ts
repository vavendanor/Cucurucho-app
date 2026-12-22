import { Periodo, rango, sumar } from './fechas';

export type Familia = { id: string; nombre: string; codigo: string; zona: string; hora_manana: string; hora_tarde: string };
export type Nino = { id: string; nombre: string; apodo: string | null; emoji: string; color: string; creado_at: string };
export const comoLeDicen = (n: Nino) => n.apodo ?? n.nombre;
export type Tarea = {
  id: string; titulo: string; emoji: string; detalle: string | null; puntos: number; periodo: Periodo; repite: boolean; dias_semana: number[];
  fecha_inicio: string; fecha_fin: string | null; hora_desde: string | null; hora_hasta: string | null; requiere_revision: boolean; pide_foto: boolean; activa: boolean;
};
export type Item = {
  id: string; familia_id: string; tarea_id: string; nino_id: string; periodo: Periodo; inicio: string; fin: string; puntos: number;
  estado: 'pendiente' | 'enviada' | 'aprobada'; vence_at: string; cierra_at: string; hecha_at: string | null; foto: string | null; nota: string | null;
};
export type Recompensa = {
  id: string; nino_id: string | null; titulo: string; emoji: string; tipo: 'meta' | 'puntos'; costo: number | null; periodo: Periodo | null; porcentaje: number; activa: boolean;
};
export type Canje = { id: string; nino_id: string; recompensa_id: string | null; titulo: string; emoji: string; costo: number; inicio: string | null; estado: 'pendiente' | 'entregada' | 'cancelada'; creado_at: string };
export type Aviso = { id: string; tipo: string; titulo: string; cuerpo: string; leido: boolean; creado_at: string };

// Mismas reglas que private.revisar_metas en la base de datos.
export function itemsDe(items: Item[], nino: string, p: Periodo, dia: string) {
  const [a, b] = rango(p, dia);
  return items.filter((i) => i.nino_id === nino && i.fin >= a && i.fin <= b && (i.periodo === 'dia' || p === 'mes' || i.periodo === p));
}
export const avance = (l: Item[]) => ({ total: l.length, listas: l.filter((i) => i.estado !== 'pendiente').length, aprobadas: l.filter((i) => i.estado === 'aprobada').length });
export const necesarias = (total: number, pct: number) => Math.ceil((total * pct) / 100);

/** Días seguidos con todas las tareas del día hechas. Hoy suma solo si ya terminó; los días sin tareas no cortan. */
export function racha(items: Item[], nino: string, hoy: string) {
  const dias = new Map<string, boolean>();
  for (const i of items) if (i.nino_id === nino && i.periodo === 'dia' && i.fin <= hoy) dias.set(i.fin, (dias.get(i.fin) ?? true) && i.estado !== 'pendiente');
  let n = dias.get(hoy) ? 1 : 0;
  for (let d = sumar(hoy, -1), k = 0; k < 70; k++, d = sumar(d, -1)) { const x = dias.get(d); if (x === false) break; if (x) n++; }
  return n;
}
export const vencida = (i: Item, ahora = Date.now()) => i.estado === 'pendiente' && Date.parse(i.vence_at) <= ahora;
export const cerrada = (i: Item, ahora = Date.now()) => i.estado === 'pendiente' && Date.parse(i.cierra_at) <= ahora;
