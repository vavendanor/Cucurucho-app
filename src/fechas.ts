// Fechas como texto 'AAAA-MM-DD', siempre en la zona horaria de la familia.
export type Periodo = 'dia' | 'semana' | 'mes';
const aUTC = (d: string) => new Date(d + 'T00:00:00Z');
const aTexto = (d: Date) => d.toISOString().slice(0, 10);

export const hoyEn = (zona: string, cuando = new Date()) =>
  new Intl.DateTimeFormat('en-CA', { timeZone: zona, year: 'numeric', month: '2-digit', day: '2-digit' }).format(cuando);
export const sumar = (d: string, dias: number) => { const x = aUTC(d); x.setUTCDate(x.getUTCDate() + dias); return aTexto(x); };
export const diaSemana = (d: string) => aUTC(d).getUTCDay() || 7; // 1 = lunes

export function rango(p: Periodo, d: string): [string, string] {
  if (p === 'dia') return [d, d];
  if (p === 'semana') { const l = sumar(d, 1 - diaSemana(d)); return [l, sumar(l, 6)]; }
  const x = aUTC(d);
  return [d.slice(0, 8) + '01', aTexto(new Date(Date.UTC(x.getUTCFullYear(), x.getUTCMonth() + 1, 0)))];
}
export const mover = (p: Periodo, d: string, n: 1 | -1) => {
  if (p === 'dia') return sumar(d, n);
  if (p === 'semana') return sumar(d, 7 * n);
  return n === 1 ? sumar(rango('mes', d)[1], 1) : rango('mes', sumar(rango('mes', d)[0], -1))[0];
};

const DIAS = ['lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado', 'domingo'];
const MESES = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];
const mayus = (s: string) => s[0].toUpperCase() + s.slice(1);
const corto = (d: string) => `${+d.slice(8)} ${MESES[+d.slice(5, 7) - 1].slice(0, 3)}`;

export function nombreRango(p: Periodo, d: string, hoy: string) {
  if (p === 'dia') {
    if (d === hoy) return 'Hoy';
    if (d === sumar(hoy, -1)) return 'Ayer';
    if (d === sumar(hoy, 1)) return 'Mañana';
    return `${mayus(DIAS[diaSemana(d) - 1])} ${corto(d)}`;
  }
  const [a, b] = rango(p, d);
  if (p === 'semana') return a === rango('semana', hoy)[0] ? 'Esta semana' : `${corto(a)} al ${corto(b)}`;
  return mayus(MESES[+d.slice(5, 7) - 1]) + (d.slice(0, 4) === hoy.slice(0, 4) ? '' : ' ' + d.slice(0, 4));
}
export const fechaLarga = (d: string) => `${mayus(DIAS[diaSemana(d) - 1])} ${+d.slice(8)} de ${MESES[+d.slice(5, 7) - 1]}`;
export const hora = (h?: string | null) => (h ? h.slice(0, 5) : '');
export function haceCuanto(iso: string) {
  const m = Math.max(0, Math.round((Date.now() - Date.parse(iso)) / 60000));
  if (m < 1) return 'ahora'; if (m < 60) return `hace ${m} min`;
  if (m < 1440) return `hace ${Math.floor(m / 60)} h`;
  const d = Math.floor(m / 1440); return d === 1 ? 'ayer' : `hace ${d} días`;
}
