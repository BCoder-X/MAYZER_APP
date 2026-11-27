// Formato de datos de la ventana «Respaldos» (funciones puras, sin red).

export function formatearBytes(bytes) {
  const n = Number(bytes);
  if (!Number.isFinite(n) || n <= 0) return '—';
  const unidades = ['B', 'KB', 'MB', 'GB', 'TB'];
  const i = Math.min(Math.floor(Math.log(n) / Math.log(1024)), unidades.length - 1);
  const v = n / 1024 ** i;
  return `${v >= 100 || i === 0 ? Math.round(v) : v.toFixed(1)} ${unidades[i]}`;
}

export function haceCuanto(iso, ahora = Date.now()) {
  const t = Date.parse(iso);
  if (!Number.isFinite(t)) return '—';
  const min = Math.max(0, Math.round((ahora - t) / 60000));
  if (min < 1) return 'hace un momento';
  if (min < 60) return `hace ${min} min`;
  const h = Math.round(min / 60);
  if (h < 48) return `hace ${h} h`;
  return `hace ${Math.round(h / 24)} días`;
}

export const ORIGEN_LABEL = { automatico: 'Automático', manual: 'Manual', inicial: 'Inicial' };

// El cuerpo de un error de descarga llega como Blob (responseType 'blob'): hay que leerlo.
export async function mensajeErrorBlob(err, defecto) {
  const data = err?.response?.data;
  try {
    if (data instanceof Blob) return JSON.parse(await data.text()).error || defecto;
    return data?.error || defecto;
  } catch { return defecto; }
}
