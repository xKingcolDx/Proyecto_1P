export const fmtFecha = (iso) =>
  iso ? new Date(iso).toLocaleString('es-EC', { dateStyle: 'medium', timeStyle: 'short' }) : '—';

/** Lista paginada o arreglo: siempre devuelve un arreglo. */
export const asList = (res) => (Array.isArray(res) ? res : res?.data || []);

export function tiempoRestante(iso) {
  if (!iso) return '—';
  const ms = new Date(iso) - Date.now();
  const abs = Math.abs(ms);
  const h = Math.floor(abs / 3600e3);
  const m = Math.floor((abs % 3600e3) / 60e3);
  const txt = h >= 24 ? `${Math.floor(h / 24)} d ${h % 24} h` : `${h} h ${m} min`;
  return ms < 0 ? `Vencida hace ${txt}` : `Quedan ${txt}`;
}
