// Lógica pura de la ventana «Reportes» (se prueba sin red ni DOM).

// Variación porcentual frente al periodo anterior. null si no hay con qué comparar.
export function variacion(actual, anterior) {
  const a = Number(actual), b = Number(anterior);
  if (anterior == null || !Number.isFinite(a) || !Number.isFinite(b)) return null;
  if (b === 0) return a === 0 ? { dir: 'igual', pct: 0 } : { dir: 'sube', pct: null };   // sin base: no hay % posible
  const pct = Math.round(((a - b) / b) * 100);
  return { dir: pct > 0 ? 'sube' : pct < 0 ? 'baja' : 'igual', pct: Math.abs(pct) };
}

export function textoVariacion(v) {
  if (!v) return '';
  if (v.dir === 'igual') return 'Igual';
  const flecha = v.dir === 'sube' ? '▲' : '▼';
  return v.pct == null ? `${flecha} Nuevo` : `${flecha} ${v.pct} %`;
}

// Atajos de periodo: { id, label, anio, mes } relativos a «hoy».
export function atajosPeriodo(hoy = new Date()) {
  const anio = hoy.getFullYear();
  const mes = hoy.getMonth() + 1;
  const pasado = mes === 1 ? { anio: anio - 1, mes: 12 } : { anio, mes: mes - 1 };
  return [
    { id: 'mes',    label: 'Este mes',   anio,               mes },
    { id: 'pasado', label: 'Mes pasado', anio: pasado.anio,  mes: pasado.mes },
    { id: 'anio',   label: 'Este año',   anio,               mes: '' },
  ];
}

export const mismoPeriodo = (a, b) => Number(a.anio) === Number(b.anio) && Number(a.mes || 0) === Number(b.mes || 0);

export function porcentajeOcupacion(ocupacion) {
  const cupos = Number(ocupacion?.cupos) || 0;
  return cupos > 0 ? Math.round(((Number(ocupacion.inscritos) || 0) / cupos) * 100) : null;
}
