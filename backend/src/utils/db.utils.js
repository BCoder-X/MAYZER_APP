
function construirFiltroPeriodo(anio, mes, columna = 'created_at') {
  if (!anio) return { filtro: '', params: [] };

  const anioNum = Math.trunc(Number(anio));
  if (!Number.isFinite(anioNum) || anioNum < 1900 || anioNum > 2200) return { filtro: '', params: [] };

  if (mes) {
    const mesNum   = Math.trunc(Number(mes));
    if (!Number.isFinite(mesNum) || mesNum < 1 || mesNum > 12) return { filtro: `AND ${columna} >= ? AND ${columna} < ?`, params: [`${anioNum}-01-01`, `${anioNum + 1}-01-01`] };
    const inicio   = `${anioNum}-${String(mesNum).padStart(2, '0')}-01`;
    const mesNext  = mesNum === 12 ? 1 : mesNum + 1;
    const anioNext = mesNum === 12 ? anioNum + 1 : anioNum;
    const fin      = `${anioNext}-${String(mesNext).padStart(2, '0')}-01`;
    return {
      filtro: `AND ${columna} >= ? AND ${columna} < ?`,
      params: [inicio, fin],
    };
  }

  return {
    filtro: `AND ${columna} >= ? AND ${columna} < ?`,
    params: [`${anioNum}-01-01`, `${anioNum + 1}-01-01`],
  };
}

function normalizarPaginacion(query) {
  const paginaRaw   = query.page      ?? query.pagina     ?? 1;
  const porPaginaRaw= query.limit     ?? query.por_pagina ?? 25;

  // Siempre enteros finitos: estos valores se interpolan en LIMIT/OFFSET (no admiten marcadores).
  const aEntero = (v, defecto) => { const n = Math.trunc(Number(v)); return Number.isFinite(n) ? n : defecto; };
  const pagina = Math.min(1_000_000, Math.max(1, aEntero(paginaRaw, 1)));
  const limit  = Math.max(1, Math.min(500, aEntero(porPaginaRaw, 25)));
  const offset = (pagina - 1) * limit;
  return { limit, offset, pagina };
}

module.exports = { construirFiltroPeriodo, normalizarPaginacion };
