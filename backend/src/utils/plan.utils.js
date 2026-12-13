const { PLANES_PROTEGIDOS, CARACTERISTICAS_B2B } = require('../config/planes');

// Catálogo comercial (tabla `plan`): lectura, formato y validación. Los planes los administra el SUPERVISOR;
// la web pública y las reglas de negocio (límites, cupo de cuentas) leen SIEMPRE de la BD.

const MAX_CARACTERISTICAS = 15;
const MAX_LARGO_CARACTERISTICA = 120;
const MAX_PRECIO = 999999999;
const MAX_CUENTAS = 1000;

function parsearCaracteristicas(texto) {
  if (!texto) return [];
  try {
    const v = JSON.parse(texto);
    return Array.isArray(v) ? v.filter((x) => typeof x === 'string' && x.trim()).map((x) => x.trim()) : [];
  } catch { return []; }
}

const plural = (n, s, p) => (n === 1 ? s : p);

// Líneas que se derivan de los límites NUMÉRICOS del plan (así el texto público nunca contradice lo que el
// sistema aplica). Van antes de las características escritas por el SUPERVISOR.
function lineasDeLimites(fila) {
  const l = [];
  if (fila.max_instructores != null) l.push(`Hasta ${fila.max_instructores} ${plural(fila.max_instructores, 'instructor', 'instructores')}`);
  if (fila.max_cursos != null) l.push(`Hasta ${fila.max_cursos} ${plural(fila.max_cursos, 'curso activo', 'cursos activos')}`);
  return l;
}

/** Fila de BD → objeto de API (camelCase). `completo` agrega los campos de administración. */
function formatearPlan(f, { completo = false } = {}) {
  const base = parsearCaracteristicas(f.caracteristicas);
  const plan = {
    codigo: f.codigo, nombre: f.nombre, segmento: f.segmento,
    tipoCompania: f.segmento === 'B2C' ? 'PROFESIONAL' : 'EMPRESARIAL',
    precioMensual: Number(f.precio_mensual), cuentas: f.cuentas,
    precioPorCuenta: Math.round(Number(f.precio_mensual) / f.cuentas),
    maxInstructores: f.max_instructores ?? null, maxCursos: f.max_cursos ?? null,
    descripcion: f.descripcion ?? '', destacado: !!f.destacado,
    caracteristicas: [...lineasDeLimites(f), ...base],
  };
  if (completo) {
    Object.assign(plan, {
      caracteristicasBase: base, activo: !!f.activo, predeterminado: !!f.predeterminado,
      protegido: PLANES_PROTEGIDOS.includes(f.codigo), companiasUsando: Number(f.companias_usando ?? 0),
    });
  }
  return plan;
}

const SQL_LISTA = `
  SELECT p.*, (SELECT COUNT(*) FROM compania c WHERE c.plan = p.codigo) AS companias_usando
  FROM plan p`;

async function listarPlanes(db, { soloActivos = false } = {}) {
  const [filas] = await db.query(`${SQL_LISTA} ${soloActivos ? 'WHERE p.activo = 1' : ''}
    ORDER BY FIELD(p.segmento, 'B2C', 'B2B'), p.cuentas, p.precio_mensual, p.codigo`);
  return filas;
}

async function obtenerPlan(db, codigo) {
  if (typeof codigo !== 'string' || !codigo) return null;
  const [[fila]] = await db.query(`${SQL_LISTA} WHERE p.codigo = ?`, [codigo]);
  return fila ?? null;
}

function entero(v) {
  if (typeof v === 'number') return Number.isInteger(v) ? v : NaN;
  if (typeof v === 'string' && /^\d+$/.test(v.trim())) return Number(v.trim());
  return NaN;
}
const vacio = (v) => v === undefined || v === null || v === '';

/**
 * Valida el cuerpo de crear/editar un plan. Devuelve { errores, datos } (datos solo con lo recibido y válido).
 * `creacion`: exige nombre, precio y cuentas. Nunca toma `codigo`, `segmento`, `predeterminado` del cliente.
 */
function validarPlan(body, { creacion }) {
  const b = body ?? {};
  const e = {}; const d = {};
  if (creacion || b.nombre !== undefined) {
    const n = typeof b.nombre === 'string' ? b.nombre.trim().replace(/\s+/g, ' ') : '';
    if (n.length < 2 || n.length > 80) e.nombre = 'El nombre debe tener entre 2 y 80 caracteres'; else d.nombre = n;
  }
  if (creacion || b.precioMensual !== undefined) {
    const p = entero(b.precioMensual);
    if (!Number.isInteger(p) || p < 1 || p > MAX_PRECIO) e.precioMensual = 'El precio mensual debe ser un entero en pesos entre 1 y 999.999.999'; else d.precio_mensual = p;
  }
  if (creacion || b.cuentas !== undefined) {
    const c = entero(b.cuentas);
    if (!Number.isInteger(c) || c < 1 || c > MAX_CUENTAS) e.cuentas = `La cantidad de cuentas debe estar entre 1 y ${MAX_CUENTAS}`; else d.cuentas = c;
  }
  for (const [campo, col, etiqueta] of [['maxInstructores', 'max_instructores', 'instructores'], ['maxCursos', 'max_cursos', 'cursos']]) {
    if (b[campo] === undefined) continue;
    if (vacio(b[campo])) { d[col] = null; continue; }
    const v = entero(b[campo]);
    if (!Number.isInteger(v) || v < 1 || v > 100000) e[campo] = `El límite de ${etiqueta} debe ser un entero positivo (déjalo vacío para «sin tope»)`; else d[col] = v;
  }
  if (b.descripcion !== undefined) {
    const t = typeof b.descripcion === 'string' ? b.descripcion.trim() : '';
    if (t.length > 200) e.descripcion = 'La descripción admite máximo 200 caracteres'; else d.descripcion = t || null;
  }
  if (b.caracteristicas !== undefined) {
    let lista = b.caracteristicas;
    if (typeof lista === 'string') lista = lista.split(/\r?\n/);
    if (!Array.isArray(lista)) e.caracteristicas = 'Las características deben ser una lista de textos';
    else {
      const limpia = lista.map((x) => (typeof x === 'string' ? x.trim() : '')).filter(Boolean);
      if (limpia.length > MAX_CARACTERISTICAS) e.caracteristicas = `Máximo ${MAX_CARACTERISTICAS} características`;
      else if (limpia.some((x) => x.length > MAX_LARGO_CARACTERISTICA)) e.caracteristicas = `Cada característica admite máximo ${MAX_LARGO_CARACTERISTICA} caracteres`;
      else d.caracteristicas = JSON.stringify(limpia);
    }
  }
  for (const campo of ['destacado', 'activo']) {
    if (b[campo] === undefined) continue;
    if (typeof b[campo] !== 'boolean') e[campo] = 'Valor inválido'; else d[campo] = b[campo] ? 1 : 0;
  }
  return { errores: e, datos: d };
}

/** Código estable para un paquete nuevo: PAQUETE_<cuentas>, con sufijo si ya existe. */
async function codigoParaPaquete(db, cuentas) {
  let codigo = `PAQUETE_${cuentas}`; let i = 1;
  while (await obtenerPlan(db, codigo)) { i += 1; codigo = `PAQUETE_${cuentas}_${i}`; }
  return codigo;
}

module.exports = {
  parsearCaracteristicas, formatearPlan, listarPlanes, obtenerPlan, validarPlan, codigoParaPaquete,
  CARACTERISTICAS_B2B_POR_DEFECTO: CARACTERISTICAS_B2B, MAX_CUENTAS,
};
